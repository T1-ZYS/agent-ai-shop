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
