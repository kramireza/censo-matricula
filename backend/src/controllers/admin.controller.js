const pool = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const ExcelJS = require('exceljs');

/* ===================== */
/* LOGIN */
/* ===================== */
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;

    const result = await pool.query(
      'SELECT * FROM admins WHERE username = $1',
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Credenciales incorrectas' });
    }

    const admin = result.rows[0];
    const valido = await bcrypt.compare(password, admin.password_hash);

    if (!valido) {
      return res.status(401).json({ message: 'Credenciales incorrectas' });
    }

    const token = jwt.sign(
      { id: admin.id, rol: admin.rol },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({ token, rol: admin.rol, forzarCambio: admin.debe_cambiar_password });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error en login' });
  }
};

/* ===================== */
/* ESTADÍSTICAS */
/* ===================== */
exports.estadisticas = async (req, res) => {
  const periodo = await pool.query(
    `SELECT id FROM censos_periodos
     WHERE estado = 'abierto'
     ORDER BY id DESC
     LIMIT 1`
  );

  if (periodo.rows.length === 0) {
    return res.json({ usuarios: 0, clases: 0 });
  }

  const pid = periodo.rows[0].id;

  const usuarios = await pool.query(
    'SELECT COUNT(*) FROM censos WHERE periodo_id = $1',
    [pid]
  );

  const clases = await pool.query(
    `SELECT COUNT(DISTINCT s.asignatura)
     FROM solicitudes s
     JOIN censos c ON c.id = s.censo_id
     WHERE c.periodo_id = $1`,
    [pid]
  );

  res.json({
    usuarios: usuarios.rows[0].count,
    clases: clases.rows[0].count
  });
};

/* ===================== */
/* RESULTADOS AGRUPADOS */
/* ===================== */
exports.resultadosAgrupados = async (req, res) => {
  const periodo = await pool.query(
    `SELECT id FROM censos_periodos
     WHERE estado = 'abierto'
     ORDER BY id DESC
     LIMIT 1`
  );

  if (periodo.rows.length === 0) {
    return res.json({});
  }

  const pid = periodo.rows[0].id;

  const result = await pool.query(`
    SELECT s.asignatura, s.horario, COUNT(*) AS cantidad
    FROM solicitudes s
    JOIN censos c ON c.id = s.censo_id
    WHERE c.periodo_id = $1
    GROUP BY s.asignatura, s.horario
    ORDER BY s.asignatura, s.horario
  `, [pid]);

  const agrupado = {};

  result.rows.forEach(r => {
    if (!agrupado[r.asignatura]) {
      agrupado[r.asignatura] = [];
    }
    agrupado[r.asignatura].push({
      horario: r.horario,
      cantidad: r.cantidad
    });
  });

  res.json(agrupado);
};

/* ===================== */
/* CREAR ADMIN (SOLO SUPERADMIN) */
/* ===================== */
exports.crearAdmin = async (req, res) => {
  try {
    const { username, password, rol } = req.body;

    // Validaciones básicas
    if (!username || !password || !rol) {
      return res.status(400).json({
        message: 'Datos incompletos'
      });
    }

    // Roles permitidos
    if (!['admin', 'monitor'].includes(rol)) {
      return res.status(400).json({
        message: 'Rol inválido'
      });
    }

    // Verificar si ya existe
    const existe = await pool.query(
      'SELECT id FROM admins WHERE username = $1',
      [username]
    );

    if (existe.rowCount > 0) {
      return res.status(400).json({
        message: 'El usuario ya existe'
      });
    }

    // Hash de contraseña
    const hash = await bcrypt.hash(password, 10);

    // Insertar admin / monitor
    await pool.query(
      'INSERT INTO admins (username, password_hash, rol) VALUES ($1,$2,$3)',
      [username, hash, rol]
    );

    res.json({
      message: `Usuario ${rol} creado correctamente`
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Error al crear usuario'
    });
  }
};

/* ===================== */
/* LISTAR ADMINS */
/* ===================== */
exports.listarAdmins = async (req, res) => {
  const r = await pool.query(
    'SELECT username, rol FROM admins ORDER BY username'
  );
  res.json(r.rows);
};

/* ===================== */
/* CONFIGURAR CENSO */
/* ===================== */
exports.configurarCenso = async (req, res) => {
  const { estado } = req.body;

  /* CERRAR CENSO */
  if (estado === 'cerrado') {
    await pool.query(`
      UPDATE censos_periodos
      SET estado = 'cerrado',
          fecha_fin = NOW()
      WHERE estado = 'abierto'
    `);

    return res.json({ message: 'Censo cerrado y archivado' });
  }

  /* ABRIR CENSO (NUEVO PERIODO) */
  if (estado === 'abierto') {
    // Asegurarse que no haya otro abierto
    await pool.query(`
      UPDATE censos_periodos
      SET estado = 'cerrado',
          fecha_fin = NOW()
      WHERE estado = 'abierto'
    `);

    const nombreAuto = `Censo ${new Date().getFullYear()}-${Math.ceil((new Date().getMonth()+1)/6)}`;

    await pool.query(
      `INSERT INTO censos_periodos (nombre, estado, fecha_inicio)
       VALUES ($1, 'abierto', NOW())`,
      [nombreAuto]
    );

    return res.json({ message: 'Nuevo censo abierto' });
  }

  res.status(400).json({ message: 'Estado inválido' });
};


/* ===================== */
/* EXPORTAR TODO */
/* ===================== */
exports.exportarTodo = async (req, res) => {
  const periodo = await pool.query(
    `SELECT id, nombre FROM censos_periodos
     WHERE estado = 'abierto'
     ORDER BY id DESC
     LIMIT 1`
  );

  if (periodo.rows.length === 0) {
    return res.status(400).json({ message: 'No hay censo activo' });
  }

  const { id, nombre } = periodo.rows[0];

  const data = await pool.query(`
    SELECT c.numero_cuenta, c.campus, s.asignatura, s.modalidad, s.horario
    FROM censos c
    JOIN solicitudes s ON c.id = s.censo_id
    WHERE c.periodo_id = $1
  `, [id]);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(nombre);

  ws.addRow(['Censo:', nombre]);
  ws.addRow([]);

  ws.columns = Object.keys(data.rows[0] || {}).map(k => ({
    header: k,
    key: k
  }));

  ws.addRows(data.rows);

  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${nombre}.xlsx"`
  );

  await wb.xlsx.write(res);
  res.end();
};

/* ===================== */
/* EXPORTAR POR CLASE (PERIODO ACTIVO) */
/* ===================== */
exports.exportarPorClase = async (req, res) => {
  const { asignatura } = req.params;

  try {
    // Obtener periodo activo
    const periodo = await pool.query(
      `SELECT id, nombre
       FROM censos_periodos
       WHERE estado = 'abierto'
       ORDER BY id DESC
       LIMIT 1`
    );

    if (periodo.rows.length === 0) {
      return res.status(400).json({
        message: 'No hay censo activo'
      });
    }

    const { id: periodoId, nombre } = periodo.rows[0];

    // Obtener datos SOLO de ese periodo
    const data = await pool.query(
      `
      SELECT c.numero_cuenta, c.campus, s.modalidad, s.horario
      FROM censos c
      JOIN solicitudes s ON c.id = s.censo_id
      WHERE s.asignatura = $1
        AND c.periodo_id = $2
      `,
      [asignatura, periodoId]
    );

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(asignatura);

    // Metadata
    ws.addRow(['Censo:', nombre]);
    ws.addRow(['Asignatura:', asignatura]);
    ws.addRow([]);

    if (data.rows.length > 0) {
      ws.columns = Object.keys(data.rows[0]).map(k => ({
        header: k,
        key: k
      }));
      ws.addRows(data.rows);
    }

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asignatura}.xlsx"`
    );

    await wb.xlsx.write(res);
    res.end();

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Error al exportar por clase'
    });
  }
};


/* ===================== */
/* CAMBIAR PASSWORD SUPERADMIN */
/* ===================== */
exports.cambiarPassword = async (req, res) => {
  try {
    const { actual, nueva } = req.body;

    if (!actual || !nueva) {
      return res.status(400).json({
        message: 'Datos incompletos'
      });
    }

    const r = await pool.query(
      'SELECT password_hash FROM admins WHERE id = $1',
      [req.user.id]
    );

    if (r.rows.length === 0) {
      return res.status(404).json({
        message: 'Usuario no encontrado'
      });
    }

    const valido = await bcrypt.compare(actual, r.rows[0].password_hash);

    if (!valido) {
      return res.status(401).json({
        message: 'Contraseña actual incorrecta'
      });
    }

    const hash = await bcrypt.hash(nueva, 10);

    await pool.query(
      'UPDATE admins SET password_hash = $1 WHERE id = $2',
      [hash, req.user.id]
    );

    res.json({ message: 'Contraseña actualizada' });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Error al cambiar contraseña'
    });
  }
};

/* ===================== */
/* LISTAR CENSOS ARCHIVADOS */
/* ===================== */
exports.listarCensosArchivados = async (req, res) => {
  const r = await pool.query(`
    SELECT id, nombre, fecha_inicio, fecha_fin
    FROM censos_periodos
    WHERE estado = 'cerrado'
    ORDER BY fecha_fin DESC
  `);

  res.json(r.rows);
};

/* ===================== */
/* EXPORTAR CENSO ARCHIVADO */
/* ===================== */
exports.exportarCensoArchivado = async (req, res) => {
  const { id } = req.params;

  const periodo = await pool.query(
    'SELECT nombre FROM censos_periodos WHERE id = $1',
    [id]
  );

  if (periodo.rows.length === 0) {
    return res.status(404).json({ message: 'Censo no encontrado' });
  }

  const data = await pool.query(`
    SELECT c.numero_cuenta, c.campus,
           s.asignatura, s.modalidad, s.horario
    FROM censos c
    JOIN solicitudes s ON c.id = s.censo_id
    WHERE c.periodo_id = $1
  `, [id]);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(periodo.rows[0].nombre);

  ws.addRow(['Censo:', periodo.rows[0].nombre]);
  ws.addRow([]);

  if (data.rows.length > 0) {
    ws.columns = Object.keys(data.rows[0]).map(k => ({
      header: k,
      key: k
    }));
    ws.addRows(data.rows);
  }

  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${periodo.rows[0].nombre}.xlsx"`
  );

  await wb.xlsx.write(res);
  res.end();
};

/* ===================== */
/* ELIMINAR CENSO ARCHIVADO */
/* ===================== */
exports.eliminarCensoArchivado = async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Eliminar solicitudes
    await client.query(`
      DELETE FROM solicitudes
      WHERE censo_id IN (
        SELECT id FROM censos WHERE periodo_id = $1
      )
    `, [id]);

    // Eliminar censos
    await client.query(
      'DELETE FROM censos WHERE periodo_id = $1',
      [id]
    );

    // Eliminar periodo
    await client.query(
      'DELETE FROM censos_periodos WHERE id = $1',
      [id]
    );

    await client.query('COMMIT');

    res.json({ message: 'Censo archivado eliminado correctamente' });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    res.status(500).json({ message: 'Error al eliminar censo archivado' });
  } finally {
    client.release();
  }
};

/* ===================== */
/* MONITOREO EN TIEMPO REAL */
/* ===================== */
exports.datosMonitoreo = async (req, res) => {
  try {
    // Período activo
    const p = await pool.query(`
      SELECT id FROM censos_periodos
      WHERE estado = 'abierto'
      ORDER BY id DESC
      LIMIT 1
    `);

    if (p.rows.length === 0) {
      return res.json({ activo: false });
    }

    const periodoId = p.rows[0].id;

    // KPIs
    const totalEstudiantes = await pool.query(
      'SELECT COUNT(*) FROM censos WHERE periodo_id = $1',
      [periodoId]
    );

    const totalSolicitudes = await pool.query(
      `SELECT COUNT(*)
       FROM solicitudes s
       JOIN censos c ON c.id = s.censo_id
       WHERE c.periodo_id = $1`,
      [periodoId]
    );

    // Por asignatura
    const porAsignatura = await pool.query(`
      SELECT s.asignatura, COUNT(*) AS total
      FROM solicitudes s
      JOIN censos c ON c.id = s.censo_id
      WHERE c.periodo_id = $1
      GROUP BY s.asignatura
      ORDER BY total DESC
    `, [periodoId]);

    // Por horario
    const porHorario = await pool.query(`
      SELECT s.horario, COUNT(*) AS total
      FROM solicitudes s
      JOIN censos c ON c.id = s.censo_id
      WHERE c.periodo_id = $1
      GROUP BY s.horario
      ORDER BY s.horario
    `, [periodoId]);

    // Por campus
    const porCampus = await pool.query(`
      SELECT c.campus, COUNT(*) AS total
      FROM censos c
      WHERE c.periodo_id = $1
      GROUP BY c.campus
    `, [periodoId]);

    res.json({
      activo: true,
      kpis: {
        estudiantes: totalEstudiantes.rows[0].count,
        solicitudes: totalSolicitudes.rows[0].count
      },
      asignaturas: porAsignatura.rows,
      horarios: porHorario.rows,
      campus: porCampus.rows
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error en monitoreo' });
  }
};

/* ===================== */
/* TENDENCIA POR TIEMPO */
/* ===================== */
exports.tendenciaTiempo = async (req, res) => {
  try {
    const p = await pool.query(`
      SELECT id FROM censos_periodos
      WHERE estado='abierto'
      ORDER BY id DESC LIMIT 1
    `);

    if (p.rows.length === 0) {
      return res.json([]);
    }

    const periodoId = p.rows[0].id;

    const r = await pool.query(`
      SELECT
        DATE_TRUNC('hour', creado_en) AS hora,
        COUNT(*) AS total
      FROM censos
      WHERE periodo_id = $1
      GROUP BY hora
      ORDER BY hora
    `, [periodoId]);

    res.json(r.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Error tendencia' });
  }
};

/* ===================== */
/* HORARIOS POR ASIGNATURA */
/* ===================== */
exports.horariosPorAsignatura = async (req, res) => {
  try {
    const { nombre } = req.params;

    const p = await pool.query(`
      SELECT id FROM censos_periodos
      WHERE estado = 'abierto'
      ORDER BY id DESC
      LIMIT 1
    `);

    if (p.rows.length === 0) {
      return res.json([]);
    }

    const periodoId = p.rows[0].id;

    const r = await pool.query(`
      SELECT s.horario, COUNT(*) AS total
      FROM solicitudes s
      JOIN censos c ON c.id = s.censo_id
      WHERE c.periodo_id = $1
        AND s.asignatura = $2
      GROUP BY s.horario
      ORDER BY total DESC
    `, [periodoId, nombre]);

    res.json(r.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error horarios por asignatura' });
  }
};


/* ===================== */
/* ASIGNATURAS POR HORARIO */
/* ===================== */
exports.asignaturasPorHorario = async (req, res) => {
  try {
    const { horario } = req.params;

    const p = await pool.query(`
      SELECT id FROM censos_periodos
      WHERE estado = 'abierto'
      ORDER BY id DESC
      LIMIT 1
    `);

    if (p.rows.length === 0) {
      return res.json([]);
    }

    const periodoId = p.rows[0].id;

    const r = await pool.query(`
      SELECT s.asignatura, COUNT(*) AS total
      FROM solicitudes s
      JOIN censos c ON c.id = s.censo_id
      WHERE c.periodo_id = $1
        AND s.horario = $2
      GROUP BY s.asignatura
      ORDER BY total DESC
    `, [periodoId, horario]);

    res.json(r.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error asignaturas por horario' });
  }
};

/* ===================== */
/* ASIGNATURAS POR CAMPUS */
/* ===================== */
exports.asignaturasPorCampus = async (req, res) => {
  try {
    const { campus } = req.params;

    // Periodo activo
    const p = await pool.query(`
      SELECT id
      FROM censos_periodos
      WHERE estado = 'abierto'
      ORDER BY id DESC
      LIMIT 1
    `);

    if (p.rows.length === 0) {
      return res.json([]);
    }

    const periodoId = p.rows[0].id;

    const r = await pool.query(`
      SELECT s.asignatura, COUNT(*) AS total
      FROM solicitudes s
      JOIN censos c ON c.id = s.censo_id
      WHERE c.campus = $1
        AND c.periodo_id = $2
      GROUP BY s.asignatura
      ORDER BY total DESC
    `, [campus, periodoId]);

    res.json(r.rows);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Error al obtener asignaturas por campus'
    });
  }
};

/* ===================== */
/* HORARIOS POR CAMPUS Y ASIGNATURA */
/* ===================== */
exports.horariosPorCampusAsignatura = async (req, res) => {
  try {
    const { campus, asignatura } = req.params;

    // Periodo activo
    const p = await pool.query(`
      SELECT id
      FROM censos_periodos
      WHERE estado = 'abierto'
      ORDER BY id DESC
      LIMIT 1
    `);

    if (p.rows.length === 0) {
      return res.json([]);
    }

    const periodoId = p.rows[0].id;

    const r = await pool.query(`
      SELECT s.horario, COUNT(*) AS total
      FROM solicitudes s
      JOIN censos c ON c.id = s.censo_id
      WHERE c.campus = $1
        AND s.asignatura = $2
        AND c.periodo_id = $3
      GROUP BY s.horario
      ORDER BY total DESC
    `, [campus, asignatura, periodoId]);

    res.json(r.rows);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Error al obtener horarios por campus'
    });
  }
};

/* ===================== */
/* HORARIOS MÁS PROBABLES */
/* ===================== */
exports.horariosProbables = async (req, res) => {
  try {
    const p = await pool.query(`
      SELECT id
      FROM censos_periodos
      WHERE estado = 'abierto'
      ORDER BY id DESC
      LIMIT 1
    `);

    if (p.rows.length === 0) {
      return res.json([]);
    }

    const periodoId = p.rows[0].id;

    const r = await pool.query(`
      SELECT
        s.asignatura,
        s.horario,
        COUNT(*) AS total
      FROM solicitudes s
      JOIN censos c ON c.id = s.censo_id
      WHERE c.periodo_id = $1
      GROUP BY s.asignatura, s.horario
      ORDER BY s.asignatura, total DESC
    `, [periodoId]);

    const mapa = {};

    r.rows.forEach(row => {
      if (!mapa[row.asignatura]) {
        mapa[row.asignatura] = [];
      }
      mapa[row.asignatura].push(row.horario);
    });

    const resultado = Object.keys(mapa).map(asignatura => ({
      asignatura,
      horarios: mapa[asignatura].slice(0, 2)
    }));

    res.json(resultado);

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error horarios probables' });
  }
};

/* ===================== */
/* ELIMINAR ADMIN */
/* ===================== */
exports.eliminarAdmin = async (req, res) => {
  const { username } = req.params;

  // Evitar borrar superadmin
  if (username === 'superadmin') {
    return res.status(400).json({
      message: 'No se puede eliminar el superadmin'
    });
  }

  const r = await pool.query(
    'DELETE FROM admins WHERE username = $1 RETURNING username',
    [username]
  );

  if (r.rowCount === 0) {
    return res.status(404).json({ message: 'Administrador no encontrado' });
  }

  res.json({ message: 'Administrador eliminado' });
};

/* ===================== */
/* RESET PASSWORD ADMIN */
/* ===================== */
exports.resetearPasswordAdmin = async (req, res) => {
  try {
    const { username } = req.params;

    // No permitir resetear superadmin
    const user = await pool.query(
      'SELECT id, rol FROM admins WHERE username = $1',
      [username]
    );

    if (user.rows.length === 0) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    if (user.rows[0].rol === 'superadmin') {
      return res.status(403).json({
        message: 'No se puede resetear un superadmin'
      });
    }

    // Contraseña temporal
    const tempPassword = Math.random().toString(36).slice(-8);
    const hash = await bcrypt.hash(tempPassword, 10);

    await pool.query(
      `
      UPDATE admins
      SET password_hash = $1,
          debe_cambiar_password = true
      WHERE username = $2
      `,
      [hash, username]
    );

    res.json({
      message: 'Contraseña reseteada',
      tempPassword
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Error al resetear contraseña'
    });
  }
};

exports.cambiarPasswordObligatorio = async (req, res) => {
  try {
    const { nueva } = req.body;

    if (!nueva) {
      return res.status(400).json({
        message: 'La nueva contraseña es requerida'
      });
    }

    // Obtener estado del usuario
    const r = await pool.query(
      `
      SELECT debe_cambiar_password
      FROM admins
      WHERE id = $1
      `,
      [req.user.id]
    );

    if (r.rows.length === 0) {
      return res.status(404).json({
        message: 'Usuario no encontrado'
      });
    }

    if (!r.rows[0].debe_cambiar_password) {
      return res.status(403).json({
        message: 'No se requiere cambio de contraseña'
      });
    }

    const hash = await bcrypt.hash(nueva, 10);

    await pool.query(
      `
      UPDATE admins
      SET password_hash = $1,
          debe_cambiar_password = false
      WHERE id = $2
      `,
      [hash, req.user.id]
    );

    res.json({
      message: 'Contraseña actualizada correctamente'
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Error al cambiar contraseña'
    });
  }
};





/*const ExcelJS = require('exceljs');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });

exports.uploadEstudiantes = upload.single('archivo');*/

/* ===================== */
/* IMPORTAR ESTUDIANTES */
/* ===================== */
/*exports.importarEstudiantes = async (req, res) => {
  try {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(req.file.buffer);

    const ws = wb.worksheets[0];
    let count = 0;

    for (let i = 2; i <= ws.rowCount; i++) {
      const row = ws.getRow(i);
      const numero = row.getCell(1).value;
      const nombre = row.getCell(2).value;
      const campus = row.getCell(3).value;

      if (!numero) continue;

      await pool.query(
        `INSERT INTO estudiantes (numero_cuenta, nombre, campus)
         VALUES ($1,$2,$3)
         ON CONFLICT (numero_cuenta) DO NOTHING`,
        [numero, nombre, campus]
      );

      count++;
    }

    res.json({ message: `Estudiantes importados: ${count}` });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al importar estudiantes' });
  }
};*/

/* ===================== */
/* LISTAR ESTUDIANTES */
/* ===================== */
/*exports.listarEstudiantes = async (req, res) => {
  const r = await pool.query(
    'SELECT numero_cuenta, nombre, campus FROM estudiantes ORDER BY numero_cuenta'
  );
  res.json(r.rows);
};*/
