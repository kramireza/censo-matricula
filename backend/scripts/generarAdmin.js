require('dotenv').config(); // 👈 ESTO ES LA CLAVE

const bcrypt = require('bcrypt');
const pool = require('../src/config/db');

async function crearAdmin() {
  const passwordPlano = 'admin123';
  const hash = await bcrypt.hash(passwordPlano, 10);

  await pool.query(
    `UPDATE admins 
     SET password_hash = $1 
     WHERE username = 'kevin'`,
    [hash]
  );

  console.log('✅ Contraseña del superadmin actualizada correctamente');
  process.exit();
}

crearAdmin().catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
