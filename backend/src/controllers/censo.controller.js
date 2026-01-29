const pool = require('../config/db');

/* ===================== */
/* OBTENER PERIODO ACTIVO */
/* ===================== */
exports.obtenerPeriodoActivo = async () => {
  const r = await pool.query(
    `SELECT *
     FROM censos_periodos
     WHERE estado = 'abierto'
     ORDER BY id DESC
     LIMIT 1`
  );
  return r.rows[0] || null;
};

/* ===================== */
/* ESTADO DEL CENSO */
/* ===================== */
exports.estadoCenso = async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT estado
      FROM censos_periodos
      ORDER BY id DESC
      LIMIT 1
    `);

    res.json({
      estado: r.rows[0]?.estado || 'cerrado'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al verificar estado del censo' });
  }
};

/* ===================== */
/* VERIFICAR SI YA EXISTE CENSO */
/* ===================== */
exports.verificarCenso = async (req, res) => {
  const { numero_cuenta, campus } = req.body;

  try {
    // 1️⃣ Verificar si la cuenta existe en OTRO campus
    const cuenta = await pool.query(
      `SELECT campus
       FROM censos
       WHERE numero_cuenta = $1
       LIMIT 1`,
      [numero_cuenta]
    );

    if (
      cuenta.rows.length > 0 &&
      cuenta.rows[0].campus !== campus
    ) {
      return res.status(400).json({
        bloqueado: true,
        message: `La cuenta ${numero_cuenta} ya está registrada en el campus ${cuenta.rows[0].campus}`
      });
    }

    // 2️⃣ Verificar período activo
    const periodo = await exports.obtenerPeriodoActivo();
    if (!periodo) {
      return res.json({ existe: false });
    }

    // 3️⃣ Verificar si ya existe censo en ESTE período
    const result = await pool.query(
      `SELECT id
       FROM censos
       WHERE numero_cuenta = $1
         AND campus = $2
         AND periodo_id = $3`,
      [numero_cuenta, campus, periodo.id]
    );

    if (result.rows.length > 0) {
      return res.json({
        existe: true,
        censo_id: result.rows[0].id
      });
    }

    res.json({ existe: false });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al verificar censo' });
  }
};

/* ===================== */
/* CREAR O ACTUALIZAR CENSO */
/* ===================== */
exports.guardarCenso = async (req, res) => {
  const periodo = await exports.obtenerPeriodoActivo();

  if (!periodo) {
    return res.status(403).json({ message: 'El censo está cerrado' });
  }

  const { numero_cuenta, campus, asignaturas } = req.body;

  if (!asignaturas || asignaturas.length === 0 || asignaturas.length > 6) {
    return res.status(400).json({
      message: 'Debe enviar entre 1 y 6 asignaturas'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    /* ===================== */
    /* VALIDAR CUENTA VS CAMPUS */
    /* ===================== */
    const cuentaExistente = await client.query(
      `SELECT campus
       FROM censos
       WHERE numero_cuenta = $1
       LIMIT 1`,
      [numero_cuenta]
    );

    if (
      cuentaExistente.rows.length > 0 &&
      cuentaExistente.rows[0].campus !== campus
    ) {
      throw new Error(
        `La cuenta ${numero_cuenta} ya está registrada en el campus ${cuentaExistente.rows[0].campus}`
      );
    }

    /* ===================== */
    /* VERIFICAR CENSO EN ESTE PERIODO */
    /* ===================== */
    const existe = await client.query(
      `SELECT id
       FROM censos
       WHERE numero_cuenta = $1
         AND campus = $2
         AND periodo_id = $3`,
      [numero_cuenta, campus, periodo.id]
    );

    let censoId;

    if (existe.rows.length > 0) {
      // Actualizar censo
      censoId = existe.rows[0].id;

      await client.query(
        'UPDATE censos SET actualizado_en = NOW() WHERE id = $1',
        [censoId]
      );

      await client.query(
        'DELETE FROM solicitudes WHERE censo_id = $1',
        [censoId]
      );
    } else {
      // Crear nuevo censo
      const nuevo = await client.query(
        `INSERT INTO censos (numero_cuenta, campus, periodo_id)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [numero_cuenta, campus, periodo.id]
      );

      censoId = nuevo.rows[0].id;
    }

    /* ===================== */
    /* INSERTAR SOLICITUDES */
    /* ===================== */
    for (const a of asignaturas) {
      await client.query(
        `INSERT INTO solicitudes (censo_id, asignatura, modalidad, horario)
         VALUES ($1, $2, $3, $4)`,
        [censoId, a.asignatura, a.modalidad, a.horario]
      );
    }

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Censo guardado correctamente'
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);

    res.status(400).json({
      message: error.message || 'Error al guardar el censo'
    });

  } finally {
    client.release();
  }
};

/* ===================== */
/* OBTENER CENSO PARA EDICIÓN */
/* ===================== */
exports.obtenerCensoDetalle = async (req, res) => {
  const { numero_cuenta, campus } = req.params;

  try {
    const periodo = await exports.obtenerPeriodoActivo();
    if (!periodo) {
      return res.status(404).json({ message: 'Censo cerrado' });
    }

    const r = await pool.query(
      `SELECT s.asignatura, s.modalidad, s.horario
       FROM censos c
       JOIN solicitudes s ON c.id = s.censo_id
       WHERE c.numero_cuenta = $1
         AND c.campus = $2
         AND c.periodo_id = $3`,
      [numero_cuenta, campus, periodo.id]
    );

    res.json({ asignaturas: r.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al obtener censo' });
  }
};
