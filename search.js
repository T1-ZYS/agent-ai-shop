import {searchDocuments} from './search-engine.js';

const siteBaseUrl=new URL('.',import.meta.url);
const normalizePathname=pathname=>pathname.replace(/\/?$/,'/');
const guidesPathname=new URL('guides/',siteBaseUrl).pathname;
const isGuideLibrary=()=>normalizePathname(location.pathname)===guidesPathname;

const dialog=document.querySelector('#search-dialog');
const input=document.querySelector('#site-search-input');
const list=document.querySelector('#site-search-results');
const status=document.querySelector('#search-status');
const start=document.querySelector('.search-start');
const resultsState=document.querySelector('.search-results-state');
const empty=document.querySelector('.search-no-results');
const error=document.querySelector('.search-error');
const clear=document.querySelector('.search-clear');
let indexPromise;
let selected=-1;
let matches=[];
let revision=0;
let timer;
let previousFocus;
let previousOverflow='';
let renderedQuery='';
let composing=false;

const loadIndex=()=>{
  if(!indexPromise)indexPromise=fetch(new URL('search-index.json',siteBaseUrl),{cache:'no-cache'}).then(response=>{
    if(!response.ok)throw new Error('Search unavailable');
    return response.json();
  }).then(data=>{
    if(!Array.isArray(data))throw new Error('Invalid search index');
    return data;
  }).catch(cause=>{indexPromise=undefined;throw cause;});
  return indexPromise;
};

function marked(text,terms){
  const fragment=document.createDocumentFragment();
  const words=[...new Set(terms.filter(Boolean))].sort((a,b)=>b.length-a.length);
  if(!words.length){fragment.append(document.createTextNode(text));return fragment;}
  const regex=new RegExp(words.map(word=>word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'giu');
  let cursor=0;
  for(const match of text.matchAll(regex)){
    fragment.append(document.createTextNode(text.slice(cursor,match.index)));
    const mark=document.createElement('mark');mark.textContent=match[0];mark.dataset.searchHit='';fragment.append(mark);
    cursor=match.index+match[0].length;
  }
  fragment.append(document.createTextNode(text.slice(cursor)));
  return fragment;
}

function setSelected(next,scroll=false){
  const links=[...list.querySelectorAll('.site-search-result')];
  selected=next>=0&&next<links.length?next:-1;
  links.forEach((link,i)=>link.setAttribute('aria-selected',String(i===selected)));
  if(selected>=0){
    input.setAttribute('aria-activedescendant',links[selected].id);
    if(scroll)links[selected].scrollIntoView({block:'nearest'});
  }else input.removeAttribute('aria-activedescendant');
}

function renderResults(results,query){
  renderedQuery=query;
  matches=results.slice(0,30);
  list.replaceChildren();
  matches.forEach((match,i)=>{
    const doc=match.document;
    const link=document.createElement('a');
    const url=new URL(doc.url,siteBaseUrl);
    url.searchParams.set('q',query);
    link.href=url.pathname+url.search+url.hash;
    link.id=`search-result-${i}`;link.className='site-search-result';
    link.setAttribute('role','option');link.setAttribute('aria-selected','false');link.tabIndex=-1;
    const meta=document.createElement('div');meta.className='search-result-meta';
    meta.textContent=doc.kind==='section'?`${doc.category} · ${doc.pageTitle}`:`${doc.category} · 整篇指南`;
    const title=document.createElement('div');title.className='search-result-title';title.append(marked(doc.title,match.terms));
    const snippet=document.createElement('p');snippet.className='search-result-snippet';snippet.append(marked(match.snippet,match.terms));
    link.append(meta,title,snippet);
    link.addEventListener('mousemove',()=>setSelected(i));
    link.addEventListener('click',()=>dialog.close());
    list.append(link);
  });
  status.textContent=results.length>30?'显示最相关的 30 条内容':`找到 ${results.length} 条相关内容`;
  empty.hidden=matches.length!==0;
  input.setAttribute('aria-expanded',String(matches.length>0));
  setSelected(matches.length?0:-1);
}

async function update(){
  const current=++revision;
  const query=input.value.trim().slice(0,160);
  clear.hidden=!input.value;
  start.hidden=!!query;resultsState.hidden=!query;
  empty.hidden=true;error.hidden=true;
  list.replaceChildren();matches=[];setSelected(-1);
  renderedQuery='';
  input.setAttribute('aria-expanded','false');
  if(!query){status.textContent='';return;}
  status.textContent='正在查找相关内容…';
  try{
    const documents=await loadIndex();
    if(current!==revision||!dialog.open)return;
    renderResults(searchDocuments(documents,query,{limit:31}),query);
  }catch{
    if(current!==revision||!dialog.open)return;
    status.textContent='';error.hidden=false;
  }
}

function openSearch(query){
  if(!dialog.open){
    previousFocus=document.activeElement;
    previousOverflow=document.body.style.overflow;
    dialog.showModal();document.body.style.overflow='hidden';
    const nav=document.querySelector('#main-nav');
    nav?.classList.remove('is-open');
    document.querySelector('.mobile-toggle')?.setAttribute('aria-expanded','false');
    document.querySelector('.mobile-toggle')?.setAttribute('aria-label','展开导航');
  }
  if(typeof query==='string')input.value=query.slice(0,160);
  input.focus();input.select();
  document.querySelector('.search-dialog-body').scrollTop=0;
  update();
}

document.querySelectorAll('[data-open-search]').forEach(button=>button.addEventListener('click',()=>openSearch()));
document.querySelectorAll('[data-search-query]').forEach(button=>button.addEventListener('click',()=>openSearch(button.dataset.searchQuery)));
document.querySelector('.search-close').addEventListener('click',()=>dialog.close());
clear.addEventListener('click',()=>{input.value='';input.focus();update();});
document.querySelector('[data-search-reset]').addEventListener('click',()=>{input.value='';input.focus();update();});
document.querySelector('[data-search-retry]').addEventListener('click',update);
input.addEventListener('input',event=>{revision++;clearTimeout(timer);if(event.isComposing)return;timer=setTimeout(update,80);});
input.addEventListener('compositionstart',()=>{composing=true;clearTimeout(timer);revision++;});
input.addEventListener('compositionend',()=>{composing=false;clearTimeout(timer);update();});
input.addEventListener('keydown',async event=>{
  if(event.isComposing||composing||event.keyCode===229)return;
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();
    if(matches.length)setSelected((selected+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length,true);
  }else if(event.key==='Enter'){
    event.preventDefault();
    if(renderedQuery!==input.value.trim().slice(0,160)){clearTimeout(timer);await update();}
    if(dialog.open&&renderedQuery===input.value.trim().slice(0,160)&&selected>=0)list.querySelectorAll('.site-search-result')[selected]?.click();
  }
});
dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const rect=dialog.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
});
dialog.addEventListener('close',()=>{
  clearTimeout(timer);revision++;
  document.body.style.overflow=previousOverflow;
  previousFocus?.focus({preventScroll:true});
});
document.addEventListener('keydown',event=>{
  const typing=event.target instanceof Element&&!!event.target.closest('input,textarea,select,[contenteditable="true"]');
  const shortcut=(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k';
  if(shortcut||(event.key==='/'&&!typing&&!event.metaKey&&!event.ctrlKey&&!event.altKey)){
    if(document.querySelector('#contact-dialog')?.open)return;
    event.preventDefault();openSearch();
  }
});
const isMac=/Mac|iPhone|iPad/i.test(navigator.platform||navigator.userAgent);
document.querySelectorAll('.search-shortcut').forEach(key=>{key.textContent=isMac?'⌘ K':'Ctrl K';});

let highlightRevision=0;
async function highlightTarget(){
  const current=++highlightRevision;
  const query=new URLSearchParams(location.search).get('q');
  if(!query||isGuideLibrary())return;
  const target=document.getElementById(location.hash.slice(1))||document.querySelector('.article-head');
  if(!target)return;
  if(target.matches('details'))target.open=true;
  try{
    const documents=await loadIndex();
    if(current!==highlightRevision)return;
    document.querySelectorAll('.search-target').forEach(old=>{
      old.classList.remove('search-target');
      old.querySelectorAll('mark[data-search-hit]').forEach(mark=>mark.replaceWith(document.createTextNode(mark.textContent)));
      old.normalize();
    });
    const pathname=normalizePathname(location.pathname);
    const relevant=searchDocuments(documents,query,{limit:documents.length}).filter(match=>normalizePathname(new URL(match.document.url,siteBaseUrl).pathname)===pathname);
    const terms=[...new Set(relevant.flatMap(match=>match.terms))];
    if(!terms.length)return;
    target.classList.add('search-target');
    const walker=document.createTreeWalker(target,NodeFilter.SHOW_TEXT,{acceptNode:node=>node.parentElement.closest('script,style,mark,button,select,output')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    nodes.forEach(node=>node.replaceWith(marked(node.textContent,terms)));
    target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
    const hit=target.querySelector('tbody mark[data-search-hit]');
    if(hit){
      const block=hit.closest('.guide-data');
      if(hit.closest('tr').hidden){
        const choices=block.querySelectorAll('[data-group]');
        choices[block.hasAttribute('data-period')?1:0]?.click();
      }
      hit.scrollIntoView({block:'center',inline:'center'});
    }
  }catch{}
}
const query=new URLSearchParams(location.search).get('q');
if(query&&isGuideLibrary())openSearch(query);
else highlightTarget();
window.addEventListener('hashchange',highlightTarget);
