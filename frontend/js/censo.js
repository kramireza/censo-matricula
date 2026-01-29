const API = 'http://localhost:3000/api/censo';
const formularios = document.getElementById('formularios');
const btnAgregar = document.getElementById('btnAgregar');
const btnEnviar = document.getElementById('btnEnviar');
const mensaje = document.getElementById('mensaje');

const MAX = 6;
let contador = 0;

const asignaturasPorPeriodo = {
  "PRIMER PERÍODO": [
    "EG-011 Español General",
    "BI-130 Educación Ambiental",
    "FF-101 Filosofía",
    "DET-175 Métodos Cuantitativos I"
  ],

  "SEGUNDO PERÍODO": [
    "HH-101 Historia de Honduras",
    "DIA-012 Introducción a la Informática",
    "DIA-282 Lógica Computacional",
    "DET-280 Métodos Cuantitativos II"
  ],

  "TERCER PERÍODO": [
    "IN-101 Nivel de Lengua I",
    "DIA-023 Arquitectura de Hardware",
    "DIA-033 Metodología de la Programación",
    "DET-385 Métodos Cuantitativos III",
    "CPE-0304 Contabilidad Financiera I"
  ],

  "CUARTO PERÍODO": [
    "SC-101 Sociología",
    "DIA-044 Programación Básica",
    "CE-020 Principios de Economía",
    "CE-065 Estadística Económica I",
    "CPE-0505 Contabilidad Financiera II"
  ],

  "QUINTO PERÍODO": [
    "EO- 025 Redacción General",
    "DIA-295 Estructura de Datos",
    "DIA-106 Base de Datos I",
    "CE-106 Estadística Económica II",
    "CF-110 Finanzas de Empresas"
  ],

  "SEXTO PERÍODO": [
    "DIA-148 Redes de Computadoras I",
    "DIA-065 Programación Intermedia",
    "DIA-075 Sistemas Operativos I",
    "DIA-137 Base de Datos II",
    "CE-094 Métodos y Técnicas de Investigación"
  ],

  "SÉPTIMO PERÍODO": [
    "DIA-179 Redes de Computadoras II",
    "DIA-086 Programación Avanzada",
    "DIA-096 Sistemas Operativos II",
    "AGE-102 Administración"
  ],

  "OCTAVO PERÍODO": [
    "DIA-127 Arquitectura de Software I",
    "DIA-117 Programación Aplicada",
    "DIA-168 Gestión del Capital Humano de TI y del Conocimiento"
  ],

  "NOVENO PERÍODO": [
    "DIA-158 Arquitectura de Software II",
    "DIA-309 Negocios Electrónicos",
    "AGE-286 Creatividad e Innovación Empresarial",
    "DIA-199 Políticas Públicas y Gobierno de TI"
  ],

  "DÉCIMO PERÍODO": [
    "DIA-310 Arquitectura de Software III",
    "DIA-231 Tendencias Tecnológicas",
    "DIA-320 Seguridad Informática I",
    "AGE-337 Generación de Negocios"
  ],

  "DÉCIMO PRIMER PERÍODO": [
    "DIA-189 Arquitectura de Software IV",
    "DIA-261 Gestión de Proyectos Informáticos",
    "DIA-331 Seguridad Informática II",
    "DIA-241 Auditoría en Informática"
  ],

  "DÉCIMO SEGUNDO PERÍODO": [
    "DIA-220 Aseguramiento de la Calidad de Sistemas de TI",
    "DIA-271 Seminario de Investigación",
    "DIA-210 Gerencia Informática"
  ]
};

const cuenta = localStorage.getItem('cuenta');
const campus = localStorage.getItem('campus');

if (cuenta && campus) {
  fetch(`${API}/detalle/${cuenta}/${campus}`)
    .then(r => r.json())
    .then(data => {
      if (data.asignaturas && data.asignaturas.length > 0) {
        formularios.innerHTML = '';
        contador = 0;

        data.asignaturas.forEach(a => {
          crearFormulario();
          const f = formularios.lastElementChild;
          f.querySelector('.asignatura').value = a.asignatura;
          f.querySelector('.modalidad').value = a.modalidad;
          f.querySelector('.horario').value = a.horario;
        });
      }
    });
}

// Crear formulario
function crearFormulario() {
  if (contador >= MAX) return;

  contador++;

  const div = document.createElement('div');
  div.className = 'formulario';

  div.innerHTML = `
    <select class="asignatura">
      <option value="">Asignatura</option>
      ${
        Object.entries(asignaturasPorPeriodo).map(([periodo, lista]) => `
          <optgroup label="${periodo}">
            ${lista.map(a => `<option value="${a}">${a}</option>`).join('')}
          </optgroup>
        `).join('')
      }
    </select>
    <select class="modalidad">
      <option value="">Modalidad</option>
      <option value="Presencial">Presencial</option>
      <option value="Teledocencia">Teledocencia</option>
    </select>

    <select class="horario">
      <option value="">Horario</option>
      ${Array.from({ length: 14 }, (_, i) => {
        const h = 7 + i;
        return `<option value="${h}00">${h}:00</option>`;
      }).join('')}
    </select>
  `;

  formularios.appendChild(div);
}

btnAgregar.addEventListener('click', crearFormulario);
crearFormulario();

// Enviar censo
btnEnviar.addEventListener('click', async () => {
  btnEnviar.classList.add('loading');
  btnEnviar.disabled = true;
  mensaje.style.display = 'none';

  const datos = [];

  document.querySelectorAll('.formulario').forEach(f => {
    const a = f.querySelector('.asignatura').value;
    const m = f.querySelector('.modalidad').value;
    const h = f.querySelector('.horario').value;

    if (a && m && h) {
      datos.push({ asignatura: a, modalidad: m, horario: h });
    }
  });

  // VALIDACIÓN
  if (datos.length === 0) {
    mensaje.textContent = '❌ Debe completar al menos una asignatura';
    mensaje.className = 'mensaje error';
    mensaje.style.display = 'block';

    btnEnviar.classList.remove('loading');
    btnEnviar.disabled = false;
    return;
  }

  const body = {
    numero_cuenta: localStorage.getItem('cuenta'),
    campus: localStorage.getItem('campus'),
    asignaturas: datos
  };

  try {
    const res = await fetch(`${API}/guardar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'Error al enviar el censo');
    }

    // ÉXITO
    mensaje.textContent = '✅ Censo enviado correctamente. Redirigiendo…';
    mensaje.className = 'mensaje exito';
    mensaje.style.display = 'block';

    localStorage.removeItem('cuenta');
    localStorage.removeItem('campus');

    setTimeout(() => {
      window.location.href = 'index.html';
    }, 1500);

  } catch (error) {
    // ERROR REAL
    mensaje.textContent = `❌ ${error.message}`;
    mensaje.className = 'mensaje error';
    mensaje.style.display = 'block';

    btnEnviar.classList.remove('loading');
    btnEnviar.disabled = false;
  }
});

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
