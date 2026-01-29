const cuentaInput = document.getElementById('cuenta');
const campusSelect = document.getElementById('campus');
const btnCenso = document.getElementById('btnCenso');
const badge = document.getElementById('badgeEstado');
const mensaje = document.getElementById('mensaje');

const API = 'http://localhost:3000/api/censo';

function validarCampos() {
  btnCenso.disabled = !(cuentaInput.value.length >= 8 && campusSelect.value);
}

cuentaInput.addEventListener('input', validarCampos);
campusSelect.addEventListener('change', validarCampos);

fetch(`${API}/estado`)
  .then(res => res.json())
  .then(data => {
    if (data.estado === 'abierto') {
      badge.textContent = 'Censo Abierto';
      badge.className = 'badge abierto';
    } else {
      badge.textContent = 'Censo Cerrado';
      badge.className = 'badge cerrado';
      btnCenso.disabled = true;
    }
  });

btnCenso.addEventListener('click', async () => {
  btnCenso.classList.add('loading');
  btnCenso.disabled = true;
  mensaje.style.display = 'none';

  const numero_cuenta = cuentaInput.value.trim();
  const campus = campusSelect.value;

  try {
    /* 1️⃣ Verificar estado del censo */
    const estadoRes = await fetch(`${API}/estado`);
    const estadoData = await estadoRes.json();

    if (estadoData.estado !== 'abierto') {
      mensaje.textContent = '⚠️ El censo está cerrado. No es posible ingresar asignaturas.';
      mensaje.className = 'mensaje error';
      mensaje.style.display = 'block';
      return;
    }

    /* 2️⃣ Verificar si ya existe censo */
    const res = await fetch(`${API}/verificar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numero_cuenta, campus })
    });

    const data = await res.json();

    // 🚫 BLOQUEO POR CAMPUS
    if (data.bloqueado) {
      mensaje.textContent = data.message;
      mensaje.className = 'mensaje error';
      mensaje.style.display = 'block';

      btnCenso.classList.remove('loading');
      validarCampos();
      return;
    }

    // ✏️ EDICIÓN NORMAL
    if (data.existe) {
      const editar = await popupConfirm(
        'Ya realizaste el censo.\n¿Deseas editarlo?'
      );
      if (!editar) {
        btnCenso.classList.remove('loading');
        validarCampos();
        return;
      }
    }

    /* 3️⃣ Guardar datos y redirigir */
    localStorage.setItem('cuenta', numero_cuenta);
    localStorage.setItem('campus', campus);

    mensaje.textContent = 'Redirigiendo al formulario de asignaturas…';
    mensaje.className = 'mensaje info';
    mensaje.style.display = 'block';

    setTimeout(() => {
      window.location.href = 'censo.html';
    }, 700);

  } catch (err) {
    mensaje.textContent = 'Error al verificar el estado del censo';
    mensaje.className = 'mensaje error';
    mensaje.style.display = 'block';
  } finally {
    btnCenso.classList.remove('loading');
    btnCenso.disabled = false;
  }
});

// LOGIN OCULTO
let clicks = 0;
document.getElementById('titulo').onclick = () => {
  if (++clicks === 5) {
    clicks = 0;
    window.location.href = 'admin-login.html';
  }
};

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


