const API = 'http://localhost:3000/api/admin';
const API_CENSO = 'http://localhost:3000/api/censo';

const token = localStorage.getItem('adminToken');
const rol = localStorage.getItem('adminRol');

if (!token) window.location.href = 'admin-login.html';

/* ELEMENTOS */
const adminInfo = document.getElementById('adminInfo');
const estadoBadge = document.getElementById('estadoCensoBadge');
const estadoTexto = document.getElementById('estadoActualTexto');

const kpiUsuarios = document.getElementById('kpiUsuarios');
const kpiClases = document.getElementById('kpiClases');
const kpiEstado = document.getElementById('kpiEstado');

const tablaResultados = document.getElementById('tablaResultados');
const exportarTodo = document.getElementById('exportarTodo');

const configCerrar = document.getElementById('configCerrar');
const configAbrir = document.getElementById('configAbrir');
const cierreAuto = document.getElementById('cierreAuto');
const btnCerrar = document.getElementById('btnCerrarCenso');
const btnAbrir = document.getElementById('btnAbrirCenso');

/* ADMINISTRADORES */
const nuevoUser = document.getElementById('nuevoUser');
const nuevoPass = document.getElementById('nuevoPass');
const crearAdminBtn = document.getElementById('crearAdmin');
const tablaAdmins = document.getElementById('tablaAdmins');
const mensajeAdmin = document.getElementById('mensajeAdmin');

/* SEGURIDAD */
const passActual = document.getElementById('passActual');
const passNueva = document.getElementById('passNueva');
const passConfirmar = document.getElementById('passConfirmar');
const btnCambiarPass = document.getElementById('btnCambiarPass');
const mensajePass = document.getElementById('mensajePass');

/* ARCHIVO DE CENSOS */
const tablaArchivo = document.getElementById('tablaArchivo');

/*IMPORTAR ESTUDIANTES
const archivoEstudiantes = document.getElementById('archivoEstudiantes');
const btnImportarEstudiantes = document.getElementById('btnImportarEstudiantes');
const tablaEstudiantes = document.getElementById('tablaEstudiantes');
const mensajeEstudiantes = document.getElementById('mensajeEstudiantes');*/

/* INFO */
adminInfo.textContent = `Rol: ${rol}`;

/* PERMISOS UI */
if (rol !== 'superadmin') {
  document.querySelectorAll('.superadmin-only').forEach(e => e.remove());
}

/* TABS */
document.querySelectorAll('.tab').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab, .tab-content')
      .forEach(e => e.classList.remove('active'));

    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  };
});

/* ===================== */
/* DASHBOARD */
/* ===================== */
async function cargarDashboard() {
  const stats = await fetch(`${API}/stats`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(r => r.json());

  kpiUsuarios.textContent = stats.usuarios;
  kpiClases.textContent = stats.clases;

  const estadoData = await fetch(`${API_CENSO}/estado`).then(r => r.json());

  kpiEstado.textContent = estadoData.estado.toUpperCase();
  estadoBadge.textContent = estadoData.estado.toUpperCase();
  estadoBadge.className = `badge ${estadoData.estado}`;
  estadoTexto.textContent = estadoData.estado.toUpperCase();

  if (estadoData.estado === 'abierto') {
    configCerrar.style.display = 'block';
    configAbrir.style.display = 'none';
  } else {
    configCerrar.style.display = 'none';
    configAbrir.style.display = 'block';
  }
}

/* ===================== */
/* RESULTADOS (AGRUPADO POR ASIGNATURA) */
/* ===================== */
async function cargarResultados() {
  const data = await fetch(`${API}/agrupados`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(r => r.json());

  tablaResultados.innerHTML = '';

  Object.keys(data).forEach(asignatura => {
    const horarios = data[asignatura];

    const horariosHtml = horarios.map(h => `
      <div style="margin-left:12px; font-size:14px;">
        • ${h.horario} → ${h.cantidad} estudiante${h.cantidad > 1 ? 's' : ''}
      </div>
    `).join('');

    tablaResultados.innerHTML += `
      <tr>
        <td colspan="4">
          <strong>${asignatura}</strong>
          ${horariosHtml}
          <div style="margin-top:10px;">
            <button onclick="descargarClase('${asignatura}')">
              Descargar
            </button>
          </div>
        </td>
      </tr>
    `;
  });
}

/* ===================== */
/* EXPORTAR ACTIVO */
/* ===================== */
exportarTodo.onclick = async () => {
  const res = await fetch(`${API}/exportar`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);

  Object.assign(document.createElement('a'), {
    href: url,
    download: 'censo_activo.xlsx'
  }).click();

  URL.revokeObjectURL(url);
};

async function descargarClase(asignatura) {
  const res = await fetch(`${API}/exportar/${encodeURIComponent(asignatura)}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);

  Object.assign(document.createElement('a'), {
    href: url,
    download: `${asignatura}.xlsx`
  }).click();

  URL.revokeObjectURL(url);
}

/* ===================== */
/* CONFIG CENSO */
/* ===================== */
btnCerrar.onclick = async () => {
  await fetch(`${API}/config-censo`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      estado: 'cerrado',
      cierre_automatico: cierreAuto.value || null
    })
  });
  await popupAlert('Censo cerrado');
  cargarDashboard();
  if (rol === 'superadmin') cargarArchivoCensos();
};

btnAbrir.onclick = async () => {
  await fetch(`${API}/config-censo`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ estado: 'abierto' })
  });
  await popupAlert('Censo abierto');
  cargarDashboard();
};

/* =============================== */
/* ADMINISTRADORES */
/* =============================== */
async function cargarAdmins() {
  const admins = await fetch(`${API}/listar`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(r => r.json());

  tablaAdmins.innerHTML = '';
  admins.forEach(a => {
    let acciones = '';

    if (a.rol === 'superadmin') {
      acciones = '';
    } else {
      acciones = `
        <button onclick="resetearAdmin('${a.username}')">🔑 Reset</button>
        <button class="danger"
          onclick="eliminarAdmin('${a.username}')">🗑️ Eliminar</button>
      `;
    }

    tablaAdmins.innerHTML += `
      <tr>
        <td>${a.username}</td>
        <td>${a.rol}</td>
        <td>${acciones}</td>
      </tr>
    `;
  });
}

crearAdminBtn.onclick = async () => {
  mensajeAdmin.style.display = 'none';

  if (!nuevoUser.value || !nuevoPass.value) {
    mensajeAdmin.textContent = 'Complete usuario y contraseña';
    mensajeAdmin.className = 'mensaje error';
    mensajeAdmin.style.display = 'block';
    return;
  }

  const res = await fetch(`${API}/crear`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      username: nuevoUser.value,
      password: nuevoPass.value,
      rol: document.getElementById('nuevoRol').value
    })
  });

  const data = await res.json();

  if (!res.ok) {
    mensajeAdmin.textContent = data.message;
    mensajeAdmin.className = 'mensaje error';
    mensajeAdmin.style.display = 'block';
    return;
  }

  mensajeAdmin.textContent = 'Administrador creado correctamente';
  mensajeAdmin.className = 'mensaje exito';
  mensajeAdmin.style.display = 'block';

  nuevoUser.value = '';
  nuevoPass.value = '';

  cargarAdmins();
};

async function resetearAdmin(username) {
  const ok = await popupConfirm(
    `¿Resetear contraseña del usuario "${username}"?\n\nSe generará una contraseña temporal.`
  );
  if (!ok) return;

  const res = await fetch(
    `${API}/reset-password/${username}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }
  );

  const data = await res.json();

  if (!res.ok) {
    await popupAlert(data.message || 'Error al resetear contraseña');
    return;
  }

  await popupAlert(
    `🔑 Contraseña temporal para ${username}:\n\n${data.tempPassword}\n\n⚠️ Compártala de forma segura`
  );
}

async function eliminarAdmin(username) {
  const ok = await popupConfirm(
    `⚠️ ATENCIÓN\n\n¿Eliminar al administrador "${username}"?\nEsta acción no se puede deshacer.`
  );
  if (!ok) return;

  const res = await fetch(
    `${API}/admin/${username}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    }
  );

  if (!res.ok) {
    const data = await res.json();
    await popupAlert(data.message);
    return;
  }

  await popupAlert('Administrador eliminado');
  cargarAdmins();
}


/* =============================== */
/* SEGURIDAD – CAMBIAR PASSWORD */
/* =============================== */
if (rol === 'superadmin') {
  btnCambiarPass.onclick = async () => {
    mensajePass.style.display = 'none';

    if (!passActual.value || !passNueva.value || !passConfirmar.value) {
      mensajePass.textContent = 'Complete todos los campos';
      mensajePass.className = 'mensaje error';
      mensajePass.style.display = 'block';
      return;
    }

    if (passNueva.value !== passConfirmar.value) {
      mensajePass.textContent = 'Las contraseñas no coinciden';
      mensajePass.className = 'mensaje error';
      mensajePass.style.display = 'block';
      return;
    }

    const res = await fetch(`${API}/cambiar-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        actual: passActual.value,
        nueva: passNueva.value
      })
    });

    const data = await res.json();

    if (!res.ok) {
      mensajePass.textContent = data.message;
      mensajePass.className = 'mensaje error';
      mensajePass.style.display = 'block';
      return;
    }

    mensajePass.textContent = 'Contraseña actualizada. Cerrando sesión…';
    mensajePass.className = 'mensaje exito';
    mensajePass.style.display = 'block';

    setTimeout(() => {
      localStorage.clear();
      window.location.href = 'admin-login.html';
    }, 1500);
  };
}

/* =============================== */
/* ARCHIVO DE CENSOS (SUPERADMIN) */
/* =============================== */
async function cargarArchivoCensos() {
  const data = await fetch(`${API}/archivo`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(r => r.json());

  tablaArchivo.innerHTML = '';

  data.forEach(c => {
    tablaArchivo.innerHTML += `
      <tr>
        <td>${c.nombre}</td>
        <td>${new Date(c.fecha_inicio).toLocaleDateString()}</td>
        <td>${new Date(c.fecha_fin).toLocaleDateString()}</td>
        <td>
          <button onclick="exportarArchivado(${c.id})">Exportar</button>
        </td>
        <td>
          <button class="danger"
            onclick="eliminarArchivado(${c.id}, '${c.nombre}')">
            Eliminar
          </button>
        </td>
      </tr>
    `;
  });
}

async function exportarArchivado(id) {
  const res = await fetch(`${API}/archivo/exportar/${id}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);

  Object.assign(document.createElement('a'), {
    href: url,
    download: 'censo_archivado.xlsx'
  }).click();

  URL.revokeObjectURL(url);
}

async function eliminarArchivado(id, nombre) {
  const ok = await popupConfirm(
    `⚠️ ATENCIÓN\n\n¿Eliminar el censo "${nombre}"?\nEsta acción NO se puede deshacer.`
  );

  if (!ok) return;

  const res = await fetch(`${API}/archivo/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    await popupAlert('Error al eliminar censo');
    return;
  }

  await popupAlert('Censo eliminado correctamente');
  cargarArchivoCensos();
}

/* ===================== */
/* LOGOUT */
/* ===================== */
logout.onclick = () => {
  localStorage.clear();
  window.location.href = 'index.html';
};

/* ===================== */
/* INIT */
/* ===================== */
cargarDashboard();
cargarResultados();
if (rol === 'superadmin') {
  cargarAdmins();
  cargarArchivoCensos();
  /*cargarEstudiantes();*/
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



/*async function cargarEstudiantes() {
  const data = await fetch(`${API}/estudiantes`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(r => r.json());

  tablaEstudiantes.innerHTML = '';
  data.forEach(e => {
    tablaEstudiantes.innerHTML += `
      <tr>
        <td>${e.numero_cuenta}</td>
        <td>${e.nombre || ''}</td>
        <td>${e.campus || ''}</td>
      </tr>
    `;
  });
}

btnImportarEstudiantes.onclick = async () => {
  if (!archivoEstudiantes.files[0]) return;

  const fd = new FormData();
  fd.append('archivo', archivoEstudiantes.files[0]);

  const res = await fetch(`${API}/importar-estudiantes`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: fd
  });

  const data = await res.json();

  mensajeEstudiantes.textContent = data.message;
  mensajeEstudiantes.className = 'mensaje exito';
  mensajeEstudiantes.style.display = 'block';

  cargarEstudiantes();
};*/
