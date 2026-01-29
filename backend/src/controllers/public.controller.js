const pool = require('../config/db');

/* ===================== */
/* ESTADO PÚBLICO DEL CENSO */
/* ===================== */
exports.estadoPublico = async (req, res) => {
  try {
    // Período activo o último
    const p = await pool.query(`
      SELECT id, nombre, estado
      FROM censos_periodos
      ORDER BY id DESC
      LIMIT 1
    `);

    if (p.rows.length === 0) {
      return res.json({ activo: false });
    }

    const periodo = p.rows[0];

    // KPIs
    const estudiantes = await pool.query(
      'SELECT COUNT(*) FROM censos WHERE periodo_id = $1',
      [periodo.id]
    );

    const solicitudes = await pool.query(`
      SELECT COUNT(*)
      FROM solicitudes s
      JOIN censos c ON c.id = s.censo_id
      WHERE c.periodo_id = $1
    `, [periodo.id]);

    // Top 5 asignaturas
    const topAsignaturas = await pool.query(`
      SELECT s.asignatura, COUNT(*) AS total
      FROM solicitudes s
      JOIN censos c ON c.id = s.censo_id
      WHERE c.periodo_id = $1
      GROUP BY s.asignatura
      ORDER BY total DESC
      LIMIT 5
    `, [periodo.id]);

    res.json({
      activo: periodo.estado === 'abierto',
      nombre: periodo.nombre,
      estado: periodo.estado,
      estudiantes: estudiantes.rows[0].count,
      solicitudes: solicitudes.rows[0].count,
      top: topAsignaturas.rows
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error público' });
  }
};
