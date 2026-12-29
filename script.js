(() => {
  'use strict';
  const content = window.SITE_CONTENT || {};
  const { profile = {}, sections: titles = {}, links: profiles = {} } = content;
  const list = key => Array.isArray(content[key]) ? content[key] : [];
  const byId = id => document.getElementById(id);
  const clone = id => byId(id).content.firstElementChild.cloneNode(true);
  document.documentElement.dataset.pageMode = 'public';

  function urlFor(value, image = false) {
    const url = String(value || '').trim();
    if (/[\r\n]/.test(url)) return '';
    if (image && /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(url)) return url;
    if (/^(?:https?:\/\/|assets\/|\.\.?\/|\/(?!\/)|#)/i.test(url)) return url;
    return '';
  }

  function resource(url, text, arrow = false) {
    const el = document.createElement(urlFor(url) ? 'a' : 'span');
    if (el.tagName === 'A') {
      el.href = urlFor(url);
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
    }
    el.textContent = text;
    if (arrow && el.href) el.append(clone('external-icon'));
    return el;
  }

  function emphasize(el, text, term, tag) {
    const index = text.indexOf(term);
    if (index === -1) {
      el.textContent = text;
      return;
    }
    const word = document.createElement(tag);
    word.textContent = term;
    el.replaceChildren(text.slice(0,index), word, text.slice(index+term.length));
  }

  function renderProfile() {
    const name = profile.name || 'Keheng Zhu';
    const parts = name.trim().split(/\s+/);
    const last = parts.pop();
    byId('person-name').firstChild.nodeValue = parts.length ? parts.join(' ') + ' ' : '';
    document.querySelector('.surname').firstChild.nodeValue = last;
    document.querySelector('.identity span').textContent = name;
    document.querySelector('.identity').setAttribute('aria-label', name + ', home');
    document.querySelector('.copyright').textContent = '© ' + new Date().getFullYear() + ' ' + name;
    byId('hero-media').src = urlFor(profile.heroImage, true) || 'assets/campus.jpg';
    const avatar = urlFor(profile.avatar, true);
    if (avatar) {
      byId('profile-avatar').src = avatar;
      byId('profile-avatar').hidden = false;
    }
    if (profile.bio) {
      emphasize(byId('hero-bio'), profile.bio.replace('I study', 'I\u00a0study'), 'geometric topology', 'em');
      document.querySelector('meta[name="description"]').content = profile.bio;
    }
    const interests = document.querySelector('.interests');
    interests.hidden = !profile.interests;
    interests.textContent = profile.interests || '';
    for (const key of ['education','works','papers']) {
      if (titles[key+'Title']) byId(key+'-title').textContent = titles[key+'Title'];
    }
    const email = String(profile.email || '').replace(/[\r\n]/g,'').trim();
    if (email) {
      byId('email-link').href = byId('contact-email').href = 'mailto:' + email;
      byId('email-link').title = email;
      byId('contact-email').querySelector('span').textContent = email;
    }
    for (const link of document.querySelectorAll('[data-profile]')) {
      const url = urlFor(profiles[link.dataset.profile]);
      if (url) {
        link.href = link.title = url;
      } else if (link.id === 'scholar-hero-link') {
        link.href = '#papers';
        link.textContent = 'View publications';
        for (const attr of ['rel','target','title']) link.removeAttribute(attr);
      } else {
        link.hidden = true;
      }
    }
    for (const [key,label] of [['linkedin','LinkedIn'],['cv','CV']]) {
      if (urlFor(profiles[key])) document.querySelector('footer .contact-row').append(resource(profiles[key],label,true));
    }
  }

  function renderEducation(item) {
    const row = clone('education-template');
    const detail = (item.description || '').trim().replace(/^Research focus:\s*/,'');
    row.querySelector('.period').textContent = (item.period || '').replace(' — ','–');
    row.querySelector('h3').textContent = item.institution;
    row.querySelector('p').textContent = [item.degree,detail].filter(Boolean).join(' · ');
    row.querySelector('.place').textContent = item.location || '';
    return row;
  }

  function renderWork(item) {
    const row = clone('work-template');
    row.querySelector('h3').append(resource(item.linkUrl,item.title,true));
    row.querySelector('p').textContent = item.description || '';
    return row;
  }

  function paperKind(paper) {
    if (paper.status === 'To appear') return 'forthcoming';
    return paper.venue === 'Preprint' || !paper.venue ? 'preprint' : 'published';
  }

  function renderPaper(paper) {
    const row = clone('paper-template');
    const kind = row.dataset.kind = paperKind(paper);
    const forthcoming = /^Journal of /i.test(paper.venue) ? 'To appear in the' : 'To appear in';
    const type = kind === 'forthcoming' && paper.venue ? forthcoming : paper.status || (kind === 'preprint' ? 'Preprint' : 'Published');
    const meta = row.querySelector('.paper-meta');
    meta.querySelector('.type').textContent = type;
    const journal = paper.venue;
    const volume = paper.volume && paper.volume + (paper.issue ? '(' + paper.issue + ')' : '');
    const locator = [volume, paper.articleNumber || (paper.pages && 'pp. ' + paper.pages)].filter(Boolean).join(', ');
    const year = paper.year ? '(' + paper.year + ')' : '';
    const details = [locator, year].filter(Boolean).join(' ');
    if (journal && kind !== 'preprint') {
      const venue = document.createElement('span');
      venue.className = 'journal';
      venue.textContent = journal;
      meta.append(' ', venue);
    }
    if (details) {
      const info = document.createElement('span');
      info.className = 'year';
      info.textContent = locator ? details : paper.year;
      meta.append(' ', info);
    }

    const doi = urlFor(paper.doiUrl);
    const arxiv = urlFor(paper.arxivUrl);
    const primary = doi || arxiv || urlFor(paper.projectUrl) || urlFor(paper.pdfUrl);
    const title = resource(primary,'');
    const text = paper.title.replaceAll('Edwards-Anderson','Edwards–Anderson');
    const formula = '1 + 1/d';
    if (text.includes(formula)) {
      const [first,second] = text.split(formula);
      const math = document.createElement('span');
      math.style.whiteSpace = 'nowrap';
      emphasize(math,formula,'d','i');
      title.append(first,math,second);
    } else {
      title.textContent = text;
    }
    row.querySelector('h3').append(title);
    const byline = row.querySelector('.authors');
    if (paper.coauthors) byline.textContent = 'with ' + paper.coauthors;
    else emphasize(byline,paper.authors || '','K. Zhu','strong');
    if (paper.abstract) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = 'Abstract';
      details.append(summary,paper.abstract);
      row.querySelector('.paper-details').append(details);
    }

    const cite = row.querySelector('[data-citation]');
    const id = arxiv.split('/').pop();
    for (const [label,url] of [['DOI',doi],['arXiv',arxiv],['PDF',paper.pdfUrl],['Code',paper.codeUrl],['Project',paper.projectUrl]]) {
      if (!urlFor(url)) continue;
      const link = resource(url,label,true);
      if (label === 'DOI') link.setAttribute('aria-label','DOI ' + doi.replace('https://doi.org/',''));
      if (label === 'arXiv') link.setAttribute('aria-label','arXiv ' + id);
      cite.before(link);
    }
    const source = kind === 'forthcoming' ? [type, journal].filter(Boolean).join(' ') : kind === 'preprint' ? type : journal;
    const publication = [source, details].filter(Boolean).join(' ');
    cite.dataset.citation = [paper.authors && paper.authors + '.',paper.title + '.',publication + '.',
      !doi && id && 'arXiv:' + id + '.',primary].filter(Boolean).join(' ');
    cite.setAttribute('aria-label','Cite ' + paper.title);
    if (paper.bibtex) {
      const bibtex = document.createElement('button');
      bibtex.type = 'button';
      bibtex.dataset.bibtex = 'true';
      bibtex.dataset.citation = paper.bibtex;
      bibtex.textContent = 'BibTeX';
      cite.after(bibtex);
    }
    return row;
  }

  function updateSchema() {
    const node = byId('structured-data');
    const schema = JSON.parse(node.textContent);
    schema.name = profile.name || schema.name;
    if (profile.nameZh) schema.alternateName = profile.nameZh;
    if (profile.role) schema.jobTitle = profile.role;
    schema.email = byId('email-link').href;
    if (profile.institution) schema.affiliation.name = profile.institution;
    schema.sameAs = Object.values(profiles).filter(url=>/^https?:\/\//i.test(urlFor(url)));
    schema.alumniOf = list('education').filter(e=>e.institution).map(e=>({
      '@type':'EducationalOrganization', name:e.institution
    }));
    schema.hasPart = list('papers').filter(p=>p.title).map(p=>({
      '@type':'ScholarlyArticle', headline:p.title, author:p.authors || undefined,
      datePublished:p.year || undefined, creativeWorkStatus:p.status || undefined,
      isPartOf:p.venue && p.venue!=='Preprint' ? {'@type':'Periodical',name:p.venue} : undefined,
      identifier:urlFor(p.doiUrl) || urlFor(p.arxivUrl) || undefined,
      url:urlFor(p.doiUrl || p.arxivUrl || p.projectUrl || p.pdfUrl) || undefined,
      abstract:p.abstract || undefined
    }));
    node.textContent = JSON.stringify(schema);
  }

  renderProfile();
  updateSchema();
  byId('education-list').replaceChildren(...list('education').map(renderEducation));
  byId('works-list').replaceChildren(...list('works').map(renderWork));
  const publications = list('papers').filter(p=>p.title);
  byId('paper-list').replaceChildren(...publications.map(renderPaper));
  for (const count of document.querySelectorAll('[data-filter] sup')) {
    const key = count.parentElement.dataset.filter;
    const total = publications.filter(p=>key==='all' || paperKind(p)===key).length;
    if (key !== 'all' && !total) count.parentElement.remove();
    else count.textContent = total;
  }

  const masthead = document.querySelector('.masthead');
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('navigation');
  const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
  const sections = links.map(link=>document.querySelector(link.hash));

  function setMenu(expanded) {
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.setAttribute('aria-label',expanded ? 'Hide navigation' : 'Show navigation');
  }
  toggle.addEventListener('click',()=>setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  masthead.addEventListener('focusout',event=>{
    if (event.relatedTarget && !masthead.contains(event.relatedTarget)) setMenu(false);
  });
  document.addEventListener('click',event=>{
    if (!toggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && toggle.getAttribute('aria-expanded')==='true') {
      setMenu(false);
      toggle.focus();
    }
  });

  let lastSection = -1;
  function highlightSection() {
    masthead.classList.toggle('is-pinned',window.scrollY>12);
    const atEnd = Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight-1;
    const above = sections.filter(section=>section.getBoundingClientRect().top <= masthead.offsetHeight + 60);
    const index = atEnd ? links.length-1 : Math.max(0,above.length-1);
    if (lastSection===index) return;
    links.forEach(link=>link.removeAttribute('aria-current'));
    links[index].setAttribute('aria-current','location');
    lastSection=index;
  }
  window.addEventListener('scroll',highlightSection,{passive:true});
  window.addEventListener('resize',()=>{
    if (innerWidth>740) setMenu(false);
    highlightSection();
  });
  document.fonts.ready.then(highlightSection);
  highlightSection();

  const papers = Array.from(document.querySelectorAll('.paper'));
  const filters = Array.from(document.querySelectorAll('[data-filter]'));
  const bar = document.querySelector('.filters');
  function positionSelection(animate = false) {
    const selected = bar.querySelector('[aria-pressed="true"]');
    const bounds = selected.getBoundingClientRect();
    bar.classList.toggle('transitioning',animate);
    bar.style.setProperty('--offset',(bounds.left - bar.getBoundingClientRect().left) + 'px');
    bar.style.setProperty('--size',bounds.width + 'px');
  }
  const layoutObserver = new ResizeObserver(()=>positionSelection());
  filters.forEach(button=>layoutObserver.observe(button));
  positionSelection();
  bar.addEventListener('keydown',event=>{
    const i = filters.indexOf(event.target);
    const destination = {ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:filters.length-1}[event.key];
    if (i<0 || !Number.isInteger(destination)) return;
    event.preventDefault();
    const next = filters[(destination+filters.length)%filters.length];
    next.focus();
    next.click();
  });
  for (const filter of filters) {
    filter.addEventListener('click',()=>{
      const kind = filter.dataset.filter;
      for (const button of filters) button.setAttribute('aria-pressed',String(button===filter));
      positionSelection(true);
      let visible = 0;
      for (const paper of papers) {
        paper.hidden = kind !== 'all' && paper.dataset.kind !== kind;
        if (!paper.hidden) visible++;
      }
      document.getElementById('paper-count').textContent = visible === 1 ? '1 paper' : visible + ' papers';
      highlightSection();
    });
  }

  const dialog = document.getElementById('citation-dialog');
  const reference = document.getElementById('reference');
  const feedback = document.getElementById('copy-result');
  for (const cite of document.querySelectorAll('[data-citation]')) {
    cite.addEventListener('click',()=>{
      feedback.textContent='';
      reference.textContent=cite.dataset.citation;
      document.getElementById("citation-heading").textContent=cite.dataset.bibtex ? "BibTeX" : "Cite this paper";
      dialog.showModal();
    });
  }
  dialog.querySelector('[data-dismiss]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.querySelector('[data-copy]').addEventListener('click',async()=>{
    try {
      await navigator.clipboard.writeText(reference.textContent);
      feedback.textContent='Copied';
    } catch {
      const selection = getSelection();
      const range = document.createRange();
      range.selectNodeContents(reference);
      selection.removeAllRanges();
      selection.addRange(range);
      let copied = false;
      try { copied = document.execCommand('copy'); } catch {}
      feedback.textContent = copied ? 'Copied' : 'Use Ctrl+C or ⌘C to copy';
    }
  });
})();
