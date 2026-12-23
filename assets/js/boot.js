/* Roda antes da pintura: tamanho do texto, animações só com JS e a abertura (tela verde com a flor),
   que aparece na primeira página que a pessoa abre em cada visita. */
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  try { var t = localStorage.getItem('primavera_texto'); if (t === '1' || t === '2') d.setAttribute('data-texto', t); } catch (e) {}
  var reduz = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduz) d.classList.add('js-anima');
  var viu = false;
  try { viu = sessionStorage.getItem('primavera_intro') === '1'; } catch (e) { viu = true; }
  if (!reduz && !viu && d.getAttribute('data-pagina') !== 'erro' && !/[?&](rascunho|sem-intro)=1/.test(location.search)) {
    d.classList.add('com-intro');
    // segurança: a abertura nunca prende a página
    setTimeout(function () { d.classList.remove('com-intro'); }, 6000);
  }
  setTimeout(function () { if (!d.classList.contains('js-pronto')) d.classList.remove('js-anima'); }, 2500);
})();
