const express = require('express');
const cors = require('cors');
const pool = require('./config/db');

pool.query('SELECT NOW()')
  .then(res => console.log('Conectado a PostgreSQL:', res.rows[0]))
  .catch(err => console.error('Error DB:', err));

const censoRoutes = require('./routes/censo.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();

// Middlewares globales
app.use(cors());
app.use(express.json());

//Rutas
app.use('/api/censo', censoRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/public', require('./routes/public.routes'));

// Ruta de prueba
app.get('/', (req, res) => {
  res.json({ message: 'API Censo Matrícula funcionando correctamente' });
});

module.exports = app;
