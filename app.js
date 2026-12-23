(() => {
  const dialog = document.querySelector('#contact-dialog');
  const feedback = document.querySelector('.copy-feedback');
  const nav = document.querySelector('#main-nav');
  const toggle = document.querySelector('.mobile-toggle');
  let previousFocus;
  const closeMenu = () => { nav.querySelectorAll('details[open]').forEach(group=>group.open=false); nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded','false'); toggle.setAttribute('aria-label','展开导航'); };
  toggle.addEventListener('click', () => { const open=toggle.getAttribute('aria-expanded')!=='true'; nav.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'收起导航':'展开导航'); });
  nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',closeMenu));
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-contact]');
    if (!trigger) return;
    previousFocus = trigger;
    feedback.textContent = '';
    document.querySelector('#contact-context').textContent = trigger.dataset.contact ? `关于「${trigger.dataset.contact}」，可以通过微信交流或反馈。` : 'Claude 使用问题、内容纠错与经验交流。';
    closeMenu();
    dialog.showModal();
    document.body.style.overflow='hidden';
  });
  const close = () => dialog.close();
  document.querySelector('.close-dialog').addEventListener('click', close);
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();}});
  dialog.addEventListener('close',()=>{document.body.style.overflow='';previousFocus?.focus();});
  document.querySelector('#copy-wechat').addEventListener('click',async()=>{
    try {
      if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText('Lance51230'); }
      else { const input=document.createElement('textarea');input.value='Lance51230';input.style.position='fixed';input.style.opacity='0';dialog.append(input);input.select();const copied=document.execCommand('copy');input.remove();if(!copied)throw new Error('Copy unavailable'); }
      feedback.textContent='微信号已复制，请到微信搜索添加。';
    } catch { const range=document.createRange();range.selectNodeContents(document.querySelector('#wechat-value'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);feedback.textContent='请长按或手动复制微信号：Lance51230'; }
  });
  const guideResults = document.querySelector('#guide-results');
  if (guideResults) {
    const cards=[...guideResults.querySelectorAll('.guide-card')];
    const chips=[...document.querySelectorAll('[data-filter]')];
    chips.forEach(chip=>chip.addEventListener('click',()=>{
      const filter=chip.dataset.filter;
      chips.forEach(c=>{c.classList.toggle('active',c===chip);c.setAttribute('aria-pressed',String(c===chip));});
      let count=0;
      cards.forEach(card=>{const visible=filter==='all'||card.dataset.category===filter;card.hidden=!visible;if(visible)count++;});
      document.querySelector('.result-info').textContent=filter==='all'?`共 ${count} 篇指南`:`${filter} · ${count} 篇指南`;
      document.querySelector('.empty').hidden=count!==0;
    }));
  }
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu();});
  const groups=[...nav.querySelectorAll('.nav-group')];
  groups.forEach(group=>group.addEventListener('toggle',()=>{if(group.open)groups.forEach(other=>{if(other!==group)other.open=false;});}));
  document.addEventListener('click',event=>{if(!event.target.closest('.nav')||event.target.closest('[data-open-search]'))groups.forEach(group=>group.open=false);});
  const checks=[...document.querySelectorAll('[data-guide-check]')];
  if(checks.length){
    const updateChecks=()=>{document.querySelector('#checklist-progress').textContent=`已核对 ${checks.filter(check=>check.checked).length} / ${checks.length} 项`;};
    checks.forEach(check=>check.addEventListener('change',updateChecks));
    updateChecks();
  }
})();

for (const button of document.querySelectorAll('[data-copy-prev]')) {
  const label=button.textContent;
  button.addEventListener('click',async()=>{
    const element=button.previousElementSibling;
    try {
      await navigator.clipboard.writeText(element.textContent);
      button.textContent='已复制';
    } catch {
      const range=document.createRange();
      range.selectNodeContents(element);
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent='已选中，请手动复制';
    }
    setTimeout(()=>button.textContent=label,2200);
  });
}
for (const form of document.querySelectorAll('.guide-quiz')) {
  const advice=[
    ['共享网络请核对运营方与日志保留范围。','机房地址请核对地区与组织网络授权。','家庭网络仍需确认地区和服务资格。'],
    ['检查 DNS、WebRTC 和 IPv6。','检查断线时的路由与恢复行为。','网络切换后重新检查。'],
    ['确认付款人、退款渠道，切勿交出登录信息。','核对发卡行、币种和账单地址。','保存 Apple 收据，确认绑定账号。'],
    ['区分个人与组织会话，核对每笔订阅归属。','确认账号恢复方式可用。'],
    ['确认能长期接收验证码和复核通知。','检查邮箱恢复选项。'],
    ['对比终端与浏览器网络路径。','更新客户端后重新验证。']
  ];
  const weights=[[35,20,5],[20,10,0],[20,15,3],[18,0],[10,0],[5,0]];
  function refresh(){
    let total=0;
    for (const [i,select] of [...form.querySelectorAll('select')].entries()) {
      if(select.value!=='') total+=weights[i][select.value];
    }
    const score=Math.min(98,Math.max(5,total));
    const notes=Array.from(form.querySelectorAll('select'),(el,i)=>el.value===''?'':el.labels[0].firstChild.textContent+' · '+advice[i][el.value]).filter(Boolean);
    if(notes.length===weights.length) notes[0]='第三方自评分 '+score+' · '+(score>=65?'高档':score>=35?'中档':'低档')+'（非概率）\n'+notes[0];
    form.querySelector('output').textContent=['已选 '+notes.length+' / '+advice.length+' 项',...notes].join('\n');
  }
  form.addEventListener('change',refresh);
  form.addEventListener('reset',()=>queueMicrotask(refresh));
}

const outlineLinks=[...document.querySelectorAll('.page-outline a')];
if (outlineLinks.length) {
  const targets=outlineLinks.map(link=>document.getElementById(link.hash.slice(1)));
  let active;
  const updateOutline=()=>{
    const next=outlineLinks[Math.max(0,targets.findLastIndex(el=>!el.hidden && el.getBoundingClientRect().top<=135))];
    if(next===active)return;
    active?.removeAttribute('aria-current');
    active=next;
    active.setAttribute('aria-current','location');
  };
  window.addEventListener('scroll',updateOutline,{passive:true});
  updateOutline();
}

for(const block of document.querySelectorAll('.guide-data')){
  const options=block.querySelectorAll('[data-group]');
  const rows=block.querySelectorAll('tbody tr');
  const select=button=>{
    options.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    const group=button.dataset.group;
    rows.forEach(row=>{
      row.hidden=block.hasAttribute('data-period')
        ? !group && row.dataset.rowGroup!=='近 7 天'
        : Boolean(group && !row.dataset.rowGroup.split('|').includes(group));
      if(row.dataset.detail){
        const section=document.getElementById(row.dataset.detail).closest('section');
        section.hidden=row.hidden;
        document.querySelectorAll(`.page-outline a[href="#${section.id}"],.toc-list a[href="#${section.id}"]`)
          .forEach(link=>link.hidden=row.hidden);
      }
    });
  };
  options.forEach(item=>item.addEventListener('click',()=>select(item)));
  if(options.length) select(options[0]);
  if(block.querySelector('[data-detail]')){
    const reveal=id=>{
      const section=document.getElementById(id)?.closest('section');
      if(!section?.hidden)return;
      select(options[0]);
      section.scrollIntoView({block:'start'});
    };
    window.addEventListener('hashchange',()=>reveal(location.hash.slice(1)));
    document.addEventListener('click',event=>{
      const link=event.target.closest('a[href^="#"]');
      if(link)reveal(link.hash.slice(1));
    });
  }
  const output=block.querySelector('output');
  if(output){
    const update=()=>{
      output.textContent=`已核对 ${block.querySelectorAll('input:checked').length} / ${rows.length} 项`;
    };
    block.addEventListener('change',update);
    update();
  }
}

for(const calendar of document.querySelectorAll('.count-calendar')){
  const days=[...calendar.querySelectorAll('[data-day]')];
  const choose=button=>{
    days.forEach(day=>day.setAttribute('aria-pressed',String(day===button)));
    const index=days.indexOf(button);
    const count=Number(button.querySelector('b').textContent);
    const change=index?count-Number(days[index-1].querySelector('b').textContent):0;
    const comparison=!index?'观察期首日':change===0?'与前一天持平':
      '比前一天'+(change>0?'多':'少')+Math.abs(change)+' 个';
    const cutoff=index===days.length-1?'（截至北京时间 23:36）':'';
    calendar.querySelector('output').textContent=button.dataset.day+' · '+count+' 个，'+comparison+cutoff;
  };
  days.forEach(day=>day.addEventListener('click',()=>choose(day)));
  const query=new URLSearchParams(location.search).get('q')?.trim();
  const match=days.find(day=>day.dataset.day===query);
  if(match)choose(match);
}
