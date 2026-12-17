// HTML estático de Mi día; el motor lo llena.
export const MARKUP = `<header class="top"><div class="in">
  <h1 id="ttl">Smart Calendar<small id="sub"></small></h1>
  <div class="seg" role="group" aria-label="Vista">
    <button data-v="day" aria-pressed="true">Día</button><button data-v="week" aria-pressed="false">Semana</button><button data-v="month" aria-pressed="false">Mes</button><button data-v="year" aria-pressed="false">Año</button>
  </div>
  <div class="nav"><button id="sbtn" aria-label="Buscar" title="Buscar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" style="vertical-align:middle"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button><button id="prev" aria-label="Anterior">‹</button><button id="tday" class="today">Hoy</button><button id="next" aria-label="Siguiente">›</button></div>
</div></header>
<main id="view"></main>
<div class="tbar" id="tbar" role="timer" aria-live="off"><div class="tt"><span id="tbl">Timer</span><b id="tbt">00:00</b></div><button id="tbp" aria-label="Pausar">❚❚</button><button id="tbx" aria-label="Detener">✕</button></div>
<button class="fab" id="fab" aria-label="Agregar bloque">+</button>
<div class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="shT">
  <form class="sh" id="form">
    <h3 id="shT">Bloque</h3>
    <label>Qué es<input id="fT" required placeholder="Ej. Llamar a Quadro Condo"></label>
    <div><div class="mut" style="font-size:13px;font-weight:600;margin-bottom:4px">Tipo</div><div class="typ" id="fTy"></div></div>
    <div class="two"><label>Día<input type="date" id="fD"></label><label>Hora<input type="time" id="fS" step="900"></label></div>
    <div><div class="mut" style="font-size:13px;font-weight:600;margin-bottom:4px">Duración</div><div class="durs" id="fDu"></div></div>
    <label id="fRw">Repetir<select id="fR"><option value="none">No se repite</option><option value="daily">Todos los días</option><option value="weekdays">Lunes a viernes</option><option value="weekly">Cada semana</option><option value="monthly">Cada mes</option></select></label>
    <label class="chk" id="fAw"><input type="checkbox" id="fA"> Aplicar cambios a los siguientes de esta serie</label>
    <label>Notas<textarea id="fN" rows="2" placeholder="Detalles, teléfono, dirección…"></textarea></label>
    <div class="acts" id="fAx"></div>
    <div class="acts"><button type="button" class="btn" id="fC">Cancelar</button><button class="btn pri">Guardar</button></div>
  </form>
</div>
<div class="sov" id="sov" role="dialog" aria-modal="true" aria-label="Buscar">
  <div class="spn"><div class="sbar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="sq" type="search" placeholder="Buscar bloques y notas…" autocomplete="off" aria-label="Buscar"><button id="sx" class="btn">Cerrar</button></div><div id="sres" class="sres"></div></div>
</div>
<div class="toast" id="toast"></div>`;
