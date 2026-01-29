const API = 'http://localhost:3000/api/admin';

login.onclick = async () => {
  const res = await fetch(`${API}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: user.value,
      password: pass.value
    })
  });

  const data = await res.json();

  if (!data.token) {
    await popupAlert('Credenciales incorrectas');
    return;
  }

  localStorage.setItem('adminToken', data.token);
  localStorage.setItem('adminRol', data.rol);
  localStorage.setItem('forzarCambio', data.forzarCambio);

  if (data.forzarCambio && data.rol !== 'superadmin') {
    window.location.href = 'admin-cambiar-password.html';
    return;
  }
  if (data.rol === 'monitor') {
    window.location.href = 'admin-monitor.html';
  } else {
    window.location.href = 'admin-panel.html';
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

