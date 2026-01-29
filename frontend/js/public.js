const API = 'http://localhost:3000/api/public';

const nombreCenso = document.getElementById('nombreCenso');
const estadoCenso = document.getElementById('estadoCenso');
const totalEstudiantes = document.getElementById('totalEstudiantes');
const totalSolicitudes = document.getElementById('totalSolicitudes');
const listaTop = document.getElementById('listaTop');

async function cargarPublico() {
  const res = await fetch(`${API}/estado`);
  const data = await res.json();

  if (!data.nombre) return;

  nombreCenso.textContent = data.nombre;
  totalEstudiantes.textContent = data.estudiantes;
  totalSolicitudes.textContent = data.solicitudes;

  estadoCenso.textContent = data.estado.toUpperCase();
  estadoCenso.className = `badge ${data.estado}`;

  listaTop.innerHTML = data.top
    .map((a, i) =>
      `<li>${i + 1}. ${a.asignatura} — ${a.total}</li>`
    ).join('');
}

/* 🔁 AUTO REFRESH */
setInterval(cargarPublico, 5000);
cargarPublico();
