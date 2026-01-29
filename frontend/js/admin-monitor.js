const API = 'http://localhost:3000/api/admin';
const token = localStorage.getItem('adminToken');

if (!token) window.location.href = 'admin-login.html';

/* ===================== */
/* GLOBAL DATA */
/* ===================== */
let monitorData = null;

/* KPIs */
const kpiEstudiantes = document.getElementById('kpiEstudiantes');
const kpiSolicitudes = document.getElementById('kpiSolicitudes');

/* CHARTS */
let chartAsignaturas, chartHorarios, chartCampus, chartTendencia;

/* ===================== */
/* CARGAR MONITOR */
/* ===================== */
async function cargarMonitor() {
  const res = await fetch(`${API}/monitor`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  const data = await res.json();
  if (!data.activo) return;

  monitorData = data;

  kpiEstudiantes.textContent = data.kpis.estudiantes;
  kpiSolicitudes.textContent = data.kpis.solicitudes;

  /* ASIGNATURAS */
  const labelsAsignaturas = data.asignaturas.map(a => a.asignatura);
  const valoresAsignaturas = data.asignaturas.map(a => Number(a.total));

  if (!chartAsignaturas) {
    chartAsignaturas = new Chart(document.getElementById('chartAsignaturas'), {
      type: 'bar',
      data: {
        labels: labelsAsignaturas,
        datasets: [{ data: valoresAsignaturas, backgroundColor: '#1e4db7' }]
      },
      options: { responsive: true, plugins: { legend: { display: false } } }
    });
  } else {
    chartAsignaturas.data.labels = labelsAsignaturas;
    chartAsignaturas.data.datasets[0].data = valoresAsignaturas;
    chartAsignaturas.update();
  }

  /* HORARIOS */
  const labelsHorarios = data.horarios.map(h => h.horario);
  const valoresHorarios = data.horarios.map(h => Number(h.total));

  if (!chartHorarios) {
    chartHorarios = new Chart(document.getElementById('chartHorarios'), {
      type: 'bar',
      data: {
        labels: labelsHorarios,
        datasets: [{ data: valoresHorarios, backgroundColor: '#0a2a66' }]
      },
      options: { responsive: true, plugins: { legend: { display: false } } }
    });
  } else {
    chartHorarios.data.labels = labelsHorarios;
    chartHorarios.data.datasets[0].data = valoresHorarios;
    chartHorarios.update();
  }

  /* CAMPUS */
  const labelsCampus = data.campus.map(c => c.campus);
  const valoresCampus = data.campus.map(c => Number(c.total));

  if (!chartCampus) {
    chartCampus = new Chart(document.getElementById('chartCampus'), {
      type: 'doughnut',
      data: {
        labels: labelsCampus,
        datasets: [{
          data: valoresCampus,
          backgroundColor: ['#1e4db7', '#0a2a66', '#4c72c9']
        }]
      },
      options: { responsive: true }
    });
  } else {
    chartCampus.data.labels = labelsCampus;
    chartCampus.data.datasets[0].data = valoresCampus;
    chartCampus.update();
  }
}

/* ===================== */
/* TENDENCIA */
/* ===================== */
async function cargarTendencia() {
  const res = await fetch(`${API}/tendencia`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  const data = await res.json();

  const labels = data.map(d =>
    new Date(d.hora).toLocaleTimeString([], { hour: '2-digit' })
  );
  const valores = data.map(d => Number(d.total));

  if (!chartTendencia) {
    chartTendencia = new Chart(document.getElementById('chartTendencia'), {
      type: 'line',
      data: {
        labels,
        datasets: [{
          data: valores,
          borderColor: '#1e4db7',
          tension: 0.3,
          fill: false
        }]
      }
    });
  } else {
    chartTendencia.data.labels = labels;
    chartTendencia.data.datasets[0].data = valores;
    chartTendencia.update();
  }
}

/* ===================== */
/* MODAL BASE */
/* ===================== */
const modalOverlay = document.getElementById('modalOverlay');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');
const modalClose = document.getElementById('modalClose');

function abrirModal(titulo, html) {
  modalTitle.textContent = titulo;
  modalBody.innerHTML = html;
  modalOverlay.classList.add('active');
}

function cerrarModal() {
  modalOverlay.classList.remove('active');
}

modalClose.onclick = cerrarModal;
modalOverlay.onclick = e => {
  if (e.target === modalOverlay) cerrarModal();
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') cerrarModal();
});

/* ===================== */
/* CLICK CARD ASIGNATURAS */
/* ===================== */
document.getElementById('cardAsignaturas').onclick = () => {
  if (!monitorData) return;

  const lista = [...monitorData.asignaturas]
    .sort((a, b) => Number(b.total) - Number(a.total));

  let html = `<div class="modal-list">`;

  lista.forEach(a => {
    const safe = encodeURIComponent(a.asignatura);
    const id = slug(a.asignatura);

    html += `
      <div class="modal-row clickable ${claseDemanda(a.total)}"
           onclick="cargarHorariosAsignatura('${safe}', '${a.asignatura}')">
        <span>${a.asignatura} - </span>
        <strong>Total de solicitudes: ${a.total}</strong>
      </div>
      <div class="modal-sub" id="sub-${id}"></div>
    `;
  });

  html += `</div>`;
  abrirModal('📚 Asignaturas solicitadas', html);
};

/* ===================== */
/* HORARIOS DESDE BACKEND */
/* ===================== */
async function cargarHorariosAsignatura(encoded, nombre) {
  const cont = document.getElementById(`sub-${slug(nombre)}`);

  if (cont.innerHTML.trim() !== '') {
    cont.innerHTML = '';
    return;
  }

  cont.innerHTML = `<em>Cargando horarios…</em>`;

  const res = await fetch(
    `${API}/asignaturas/${encoded}/horarios`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  const data = await res.json();

  if (!Array.isArray(data) || !data.length) {
    cont.innerHTML = `<em>No hay horarios registrados</em>`;
    return;
  }

  let html = `
    <table class="modal-table">
      <thead>
        <tr><th>Horario</th><th>Solicitudes</th></tr>
      </thead>
      <tbody>
  `;

  data.forEach(h => {
    html += `
      <tr>
        <td>${h.horario}</td>
        <td class="${claseDemanda(h.total)}"><strong>${h.total}</strong></td>
      </tr>
    `;
  });

  html += `</tbody></table>`;
  cont.innerHTML = html;
}

/* ===================== */
/* CLICK CARD HORARIOS */
/* ===================== */
document.getElementById('cardHorarios').onclick = () => {
  if (!monitorData) return;

  const lista = [...monitorData.horarios]
    .sort((a, b) => Number(b.total) - Number(a.total));

  let html = `<div class="modal-list">`;

  lista.forEach(h => {
    const safe = encodeURIComponent(h.horario);
    const id = slug(h.horario);

    html += `
      <div class="modal-row clickable ${claseDemanda(h.total)}"
           onclick="cargarAsignaturasHorario('${safe}', '${h.horario}')">
        <span>${h.horario} - </span>
        <strong>Total de solicitudes: ${h.total}</strong>
      </div>
      <div class="modal-sub" id="sub-h-${id}"></div>
    `;
  });

  html += `</div>`;
  abrirModal('⏰ Horarios solicitados', html);
};

/* ===================== */
/* ASIGNATURAS POR HORARIO */
/* ===================== */
async function cargarAsignaturasHorario(encoded, horario) {
  const cont = document.getElementById(`sub-h-${slug(horario)}`);

  if (cont.innerHTML.trim() !== '') {
    cont.innerHTML = '';
    return;
  }

  cont.innerHTML = `<em>Cargando asignaturas…</em>`;

  const res = await fetch(
    `${API}/horarios/${encoded}/asignaturas`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  const data = await res.json();

  if (!Array.isArray(data) || !data.length) {
    cont.innerHTML = `<em>No hay asignaturas registradas</em>`;
    return;
  }

  let html = `
    <table class="modal-table">
      <thead><tr><th>Asignatura</th><th>Solicitudes</th></tr></thead>
      <tbody>
  `;

  data.forEach(a => {
    html += `
      <tr>
        <td><strong>${a.asignatura}</strong></td>
        <td class="${claseDemanda(a.total)}"><strong>${a.total}</strong></td>
      </tr>
    `;
  });

  html += `</tbody></table>`;
  cont.innerHTML = html;
}

/* ===================== */
/* CLICK CARD CAMPUS */
/* ===================== */
document.getElementById('cardCampus').onclick = () => {
  if (!monitorData) return;

  const lista = [...monitorData.campus]
    .sort((a, b) => Number(b.total) - Number(a.total));

  let html = `<div class="modal-list">`;

  lista.forEach(c => {
    const safe = encodeURIComponent(c.campus);
    const id = slug(c.campus);

    html += `
      <div class="modal-row clickable ${claseDemanda(c.total)}"
           onclick="cargarAsignaturasCampus('${safe}', '${c.campus}')">
        <span>${c.campus} - </span>
        <strong>Total estudiantes: ${c.total}</strong>
      </div>
      <div class="modal-sub" id="sub-campus-${id}"></div>
    `;
  });

  html += `</div>`;
  abrirModal('🏫 Estudiantes por campus', html);
};

/* ===================== */
/* ASIGNATURAS POR CAMPUS */
/* ===================== */
async function cargarAsignaturasCampus(encodedCampus, campusNombre) {
  const cont = document.getElementById(`sub-campus-${slug(campusNombre)}`);

  if (cont.innerHTML.trim() !== '') {
    cont.innerHTML = '';
    return;
  }

  cont.innerHTML = `<em>Cargando asignaturas…</em>`;

  const res = await fetch(
    `${API}/campus/${encodedCampus}/asignaturas`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  const data = await res.json();

  if (!Array.isArray(data) || !data.length) {
    cont.innerHTML = `<em>No hay asignaturas registradas</em>`;
    return;
  }

  let html = `<div class="modal-list">`;

  data.forEach(a => {
    const safe = encodeURIComponent(a.asignatura);
    const id = slug(`${campusNombre}-${a.asignatura}`);

    html += `
      <div class="modal-asignatura-block">
        <div class="modal-row campus-row clickable ${claseDemanda(a.total)}"
             onclick="cargarHorariosCampusAsignatura(
               '${encodedCampus}',
               '${safe}',
               '${campusNombre}',
               '${a.asignatura}'
             )">
          <span><strong>${a.asignatura} - </strong></span>
          Total de solicitudes: ${a.total}
        </div>
        <div class="modal-sub" id="sub-ca-${id}"></div>
      </div>
    `;
  });

  html += `</div>`;
  cont.innerHTML = html;
}

/* ===================== */
/* HORARIOS POR CAMPUS + ASIGNATURA */
/* ===================== */
async function cargarHorariosCampusAsignatura(
  campusEnc, asignaturaEnc, campusNombre, asignaturaNombre
) {
  const cont = document.getElementById(
    `sub-ca-${slug(`${campusNombre}-${asignaturaNombre}`)}`
  );

  if (cont.innerHTML.trim() !== '') {
    cont.innerHTML = '';
    return;
  }

  cont.innerHTML = `<em>Cargando horarios…</em>`;

  const res = await fetch(
    `${API}/campus/${campusEnc}/asignaturas/${asignaturaEnc}/horarios`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  const data = await res.json();

  if (!Array.isArray(data) || !data.length) {
    cont.innerHTML = `<em>No hay horarios registrados</em>`;
    return;
  }

  let html = `
    <table class="modal-table">
      <thead><tr><th>Horario</th><th>Solicitudes</th></tr></thead>
      <tbody>
  `;

  data.forEach(h => {
    html += `
      <tr>
        <td>${h.horario}</td>
        <td class="${claseDemanda(h.total)}"><strong>${h.total}</strong></td>
      </tr>
    `;
  });

  html += `</tbody></table>`;
  cont.innerHTML = html;
}

/* ===================== */
/* TENDENCIAS */
/* ===================== */
document.getElementById('cardTendencias').onclick = abrirModalTendencias;

async function abrirModalTendencias() {
  const res = await fetch(
    `${API}/tendencias/horarios-probables`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  const data = await res.json();

  if (!Array.isArray(data) || !data.length) {
    abrirModal('📈 Tendencias', '<p>No hay datos suficientes.</p>');
    return;
  }

  let html = `<div class="modal-list">`;

  data.forEach(a => {
    html += `
      <div class="modal-section">
        <strong>${a.asignatura}</strong>
        <ul class="modal-sublist">
          ${a.horarios.map(h => `<li>⏰ ${h}</li>`).join('')}
        </ul>
      </div>
    `;
  });

  html += `
    <p class="modal-note">
      ℹ️ Los horarios mostrados corresponden a los más solicitados
      según las tendencias actuales del censo activo.
    </p>
  `;

  abrirModal('📈 Horarios más probables por asignatura', html);
}

/* ===================== */
/* CLASES + HORARIOS (VISTA DIRECTA) */
/* ===================== */
async function cargarClasesHorarios() {
  if (!monitorData) return;

  const cont = document.getElementById('tablaClasesHorarios');
  if (!cont) return;

  cont.innerHTML = '';

  const asignaturas = [...monitorData.asignaturas]
    .sort((a, b) => Number(b.total) - Number(a.total));

  for (const a of asignaturas) {
    const res = await fetch(
      `${API}/asignaturas/${encodeURIComponent(a.asignatura)}/horarios`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    const horarios = await res.json();

    let html = `
      <div class="clase-block">
        <div class="clase-header ${claseDemanda(a.total)}">
          <span>${a.asignatura}</span>
          <span>Total: ${a.total}</span>
        </div>
    `;

    if (Array.isArray(horarios) && horarios.length) {
      html += `
        <table class="horarios-table">
          <thead>
            <tr>
              <th>Horario</th>
              <th>Solicitudes</th>
            </tr>
          </thead>
          <tbody>
      `;

      horarios
        .sort((x, y) => Number(y.total) - Number(x.total))
        .forEach(h => {
          html += `
            <tr>
              <td>${h.horario}</td>
              <td class="${claseDemanda(h.total)}">
                <strong>${h.total}</strong>
              </td>
            </tr>
          `;
        });

      html += `</tbody></table>`;
    } else {
      html += `<em>No hay horarios registrados</em>`;
    }

    html += `</div>`;
    cont.innerHTML += html;
  }
}


/* ===================== */
/* UTILIDADES */
/* ===================== */
function claseDemanda(total) {
  if (total >= 5) return 'demanda-alta';
  if (total >= 3) return 'demanda-media';
  return 'demanda-baja';
}

function slug(t) {
  return t.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
}

function popupAlert(mensaje, titulo = 'Aviso') {
  return new Promise(resolve => {
    const overlay = document.getElementById('popupOverlay');
    document.getElementById('popupTitle').textContent = titulo;
    document.getElementById('popupMessage').textContent = mensaje;

    const ok = document.getElementById('popupOk');
    const cancel = document.getElementById('popupCancel');

    cancel.style.display = 'none';
    overlay.classList.add('show');

    ok.onclick = () => {
      overlay.classList.remove('show');
      resolve(true);
    };
  });
}
function popupConfirm(mensaje, titulo = 'Confirmar') {
  return new Promise(resolve => {
    const overlay = document.getElementById('popupOverlay');
    document.getElementById('popupTitle').textContent = titulo;
    document.getElementById('popupMessage').textContent = mensaje;

    const ok = document.getElementById('popupOk');
    const cancel = document.getElementById('popupCancel');

    cancel.style.display = 'inline-block';
    overlay.classList.add('show');

    ok.onclick = () => {
      overlay.classList.remove('show');
      resolve(true);
    };

    cancel.onclick = () => {
      overlay.classList.remove('show');
      resolve(false);
    };
  });
}


/* ===================== */
/* AUTO REFRESH */
/* ===================== */
setInterval(() => {
  cargarMonitor();
  cargarTendencia();
  cargarClasesHorarios();
}, 5000);

cargarMonitor();
cargarTendencia();
cargarClasesHorarios();
