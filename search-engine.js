// Local full-text search. No query or document is sent to an external service.
const CONCEPTS = [
  ['ban', ['账号被封', '账户被封', '帐号被封', '账号封禁', '账户封禁', '账号停用', '账户停用', '账号受限', '账户受限', '账号异常', '账户异常', '账户风险', '账号风险', '封号', '被封', '封禁', '停用']],
  ['refund', ['退款', '退钱', '退费', '退回费用']],
  ['apple', ['苹果', 'apple', 'app store', 'appstore']],
  ['subscription', ['订阅', '充值', '开通会员', '购买套餐']],
  ['renewal', ['自动续费', '自动续订', '续费', '续订']],
  ['cancel', ['取消订阅', '取消续费', '取消续订', '关闭续费', '退订']],
  ['login', ['登录不上', '登陆不上', '登录不了', '登陆不了', '无法登录', '无法登陆', '登录', '登陆', 'login', 'sign in']],
  ['identity', ['kyc', '身份核验', '身份验证', '实名认证', '身份认证', '核验']],
  ['account', ['账号', '账户', '帐号']],
  ['template', ['模板', '范文', '英文说明', '申诉信']],
  ['risk', ['风险控制', '风控', '防封号', '防封']],
  ['claude-code', ['claude code', 'claud code', 'claude-code', 'claudecode', 'claudcode']],
  ['claude', ['claude', 'claud', '克劳德']],
  ['certificate', ['tls', 'ssl', '证书错误', '证书校验']],
];
const STOPWORDS = new Set(['我', '我的', '我们', '你', '你的', '的', '了', '吗', '么', '呢', '啊', '呀', '是', '在', '有', '和', '与', '或', '也', '就', '都', '还', '要', '想', '想要', '怎么', '怎样', '如何', '为什么', '什么', '怎么办', '哪里', '在哪', '可以', '能', '不能', '无法', '请', '请问', '帮我', '一下', '关于', '出现', '问题', '需要', '一个', '这种', '这个', '那个', '现在', '已经', '之后', '以后', '情况']);
const SEGMENTER = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh-CN', {granularity:'word'}) : null;
const DOCUMENT_CACHE = new WeakMap();
const aliasEntries = CONCEPTS.flatMap(([key, alternatives]) => alternatives.map(alias => ({key, alias, alternatives}))).sort((a,b) => b.alias.length-a.alias.length);
const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

export function normalizeQuery(value) {
  return String(value ?? '').normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\p{S}]+/gu, ' ').replace(/\s+/g,' ').trim().slice(0,200);
}
const compact = text => text.replace(/\s+/g,'');
const latin = text => /^[a-z0-9][a-z0-9\s]*$/i.test(text);

function expression(alias) {
  const phrase = escaped(normalizeQuery(alias)).replace(/\s+/g,'\\s+');
  return new RegExp(latin(normalizeQuery(alias)) ? `\\b${phrase}\\b` : phrase, 'giu');
}

function tokenize(query) {
  let remaining = normalizeQuery(query);
  const units = new Map();
  for (const entry of aliasEntries) {
    const regex = expression(entry.alias);
    if (!regex.test(remaining)) continue;
    units.set(entry.key, {key:entry.key, source:entry.alias, alternatives:entry.alternatives.map(normalizeQuery)});
    remaining = remaining.replace(expression(entry.alias),' ');
  }
  // Remove complete question phrases before segmentation: a segmenter may
  // split “怎么办” into “怎么” and “办”, leaving a meaningless required token.
  const questionPhrases=[...STOPWORDS].filter(word=>word.length>1).sort((a,b)=>b.length-a.length);
  remaining=remaining.replace(new RegExp(questionPhrases.map(escaped).join('|'),'gu'),' ');
  const parts = SEGMENTER ? [...SEGMENTER.segment(remaining)].filter(p=>p.isWordLike).map(p=>p.segment) : remaining.match(/[a-z0-9]+|[\p{Script=Han}]+/gu) || [];
  for (const part of parts) {
    const word = part.trim();
    if (!word || STOPWORDS.has(word)) continue;
    if (!units.has(word)) units.set(word,{key:word,source:word,alternatives:[word]});
  }
  return [...units.values()].slice(0,12);
}

function prepare(document) {
  if (DOCUMENT_CACHE.has(document)) return DOCUMENT_CACHE.get(document);
  const field = value => {
    // Document bodies are not capped to the query's 200-character limit.
    const text = String(value ?? '').normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\p{S}]+/gu,' ').replace(/\s+/g,' ').trim();
    return {text, compact:compact(text), words:[...new Set(text.match(/[a-z][a-z0-9]*/g) || [])]};
  };
  const result = {title:field(document.title), parent:field(document.pageTitle), description:field(document.description), body:field(document.text)};
  DOCUMENT_CACHE.set(document,result);
  return result;
}

function editDistanceWithinOne(left,right) {
  if (Math.abs(left.length-right.length)>1) return false;
  if (left===right) return true;
  let a=0,b=0,changes=0;
  while(a<left.length && b<right.length) {
    if(left[a]===right[b]) {a++;b++;continue;}
    if(++changes>1) return false;
    if(left.length===right.length && left[a]===right[b+1] && left[a+1]===right[b]) {a+=2;b+=2;}
    else if(left.length>right.length) a++;
    else if(right.length>left.length) b++;
    else {a++;b++;}
  }
  return changes+(a<left.length || b<right.length?1:0)<=1;
}

function match(field,unit) {
  for (const term of unit.alternatives) {
    if (!term) continue;
    const found = latin(term) ? expression(term).test(field.text) : field.text.includes(term);
    if (found || (term.includes(' ') && field.compact.includes(compact(term)))) return {quality:1,term};
  }
  // Tolerate one inserted, missing, substituted or transposed letter in an
  // unknown English word. Short tokens such as IP are always matched exactly.
  if (unit.alternatives.length===1 && /^[a-z]{4,}$/.test(unit.source)) {
    const found=field.words.find(word=>editDistanceWithinOne(unit.source,word));
    if(found) return {quality:.68,term:found};
  }
  return null;
}

export function buildSnippet(value,terms=[],maxLength=155) {
  const text=String(value ?? '').replace(/\s+/g,' ').trim();
  const length=Math.max(40,Math.min(320,Number(maxLength)||155));
  if(text.length<=length) return text;
  const lower=text.toLocaleLowerCase();
  const candidates=[];
  for(const term of terms.slice(0,25)) {
    if(!term)continue;
    let start=0;
    for(let i=0;i<4;i++) {
      const position=lower.indexOf(term.toLocaleLowerCase(),start);
      if(position<0)break;
      candidates.push(Math.max(0,position-Math.floor(length*.28)));
      start=position+term.length;
    }
  }
  let best=0,bestScore=-1;
  for(const start of candidates) {
    const excerpt=lower.slice(start,start+length);
    const score=terms.reduce((sum,term)=>sum+(term && excerpt.includes(term.toLocaleLowerCase())?1:0),0);
    if(score>bestScore) {best=start;bestScore=score;}
  }
  // Keep the final excerpt full-length where possible.
  best=Math.min(best,Math.max(0,text.length-length));
  return `${best>0?'…':''}${text.slice(best,best+length)}${best+length<text.length?'…':''}`;
}

export function searchDocuments(documents,query,{limit=30,category='all'}={}) {
  const normalized=normalizeQuery(query);
  const units=tokenize(normalized);
  if(!normalized || !units.length || !Array.isArray(documents)) return [];
  const results=[];
  for(const document of documents) {
    if(!document || typeof document!=='object' || (category!=='all' && document.category!==category))continue;
    const fields=prepare(document);
    // A broad topic query should first offer its complete guide; precise
    // chapter-only queries still surface their matching section directly.
    let score=document.kind==='page'?10:0, direct=false, complete=true;
    const terms=new Set();
    for(const unit of units) {
      const title=match(fields.title,unit);
      const description=match(fields.description,unit);
      const body=match(fields.body,unit);
      const parent=document.kind==='section'?match(fields.parent,unit):null;
      if(!title && !description && !body && !parent) {complete=false;break;}
      if(title || description || body) direct=true;
      const quality=Math.max(title?.quality||0,description?.quality||0,body?.quality||0,parent?.quality||0);
      score += (title?24*title.quality:0) + (description?8*description.quality:0) + (body?5*body.quality:0) + (parent?3*parent.quality:0);
      if(quality<1)score-=2;
      for(const found of [title,description,body,parent])if(found)terms.add(found.term);
      // Highlight all equivalent words actually present in the result.
      for(const alias of unit.alternatives) {
        if([fields.title,fields.description,fields.body].some(field=>match(field,{source:alias,alternatives:[alias]})?.quality===1))terms.add(alias);
      }
    }
    if(!complete || !direct)continue;
    const full=compact(normalized);
    if(full && fields.title.compact.includes(full))score+=30;
    if(full && fields.description.compact.includes(full))score+=12;
    if(full && fields.body.compact.includes(full))score+=6;
    if(document.kind==='section' && units.every(unit=>match(fields.title,unit)))score+=8;
    const termList=[...terms].sort((a,b)=>b.length-a.length);
    results.push({document,score,terms:termList,snippet:buildSnippet(document.text||document.description||document.title,termList)});
  }
  results.sort((a,b)=>b.score-a.score || String(a.document.url).localeCompare(String(b.document.url),'zh-CN') || String(a.document.id).localeCompare(String(b.document.id)));
  return results.slice(0,Math.max(0,Math.min(100,Number(limit)||0)));
}
