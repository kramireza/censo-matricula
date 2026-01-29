const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { verificarToken, soloSuperAdmin, soloLectura } = require('../middleware/auth.middleware');

/* LOGIN */
router.post('/login', adminController.login);

/* DASHBOARD */
router.get('/stats', verificarToken, adminController.estadisticas);
router.get('/agrupados', verificarToken, adminController.resultadosAgrupados);

/* EXPORTACIONES */
router.get('/exportar', verificarToken, adminController.exportarTodo);
router.get('/exportar/:asignatura', verificarToken, adminController.exportarPorClase);

router.post('/cambiar-password-obligatorio', verificarToken, adminController.cambiarPasswordObligatorio);

/* SUPERADMIN */
router.get('/listar', verificarToken, soloSuperAdmin, adminController.listarAdmins);
router.post('/crear', verificarToken, soloSuperAdmin, adminController.crearAdmin);
router.post('/config-censo', verificarToken, soloSuperAdmin, adminController.configurarCenso);
router.post('/cambiar-password', verificarToken, soloSuperAdmin, adminController.cambiarPassword);
// Archivo de censos
router.get('/archivo', verificarToken, soloSuperAdmin, adminController.listarCensosArchivados);
router.get('/archivo/exportar/:id', verificarToken, soloSuperAdmin, adminController.exportarCensoArchivado);
router.delete('/archivo/:id', verificarToken, soloSuperAdmin, adminController.eliminarCensoArchivado);

//Monitor
router.get('/monitor', verificarToken, soloLectura, adminController.datosMonitoreo);
router.get('/tendencia', verificarToken, soloLectura, adminController.tendenciaTiempo);
// Detalle interactivo monitor
router.get('/asignaturas/:nombre/horarios', verificarToken, soloLectura, adminController.horariosPorAsignatura);
router.get('/horarios/:horario/asignaturas', verificarToken, soloLectura, adminController.asignaturasPorHorario);
// CAMPUS → ASIGNATURAS → HORARIOS 
router.get('/campus/:campus/asignaturas', verificarToken, soloLectura, adminController.asignaturasPorCampus);
router.get('/campus/:campus/asignaturas/:asignatura/horarios', verificarToken, soloLectura, adminController.horariosPorCampusAsignatura);
router.get('/tendencias/horarios-probables', verificarToken, soloLectura, adminController.horariosProbables);
// Administradores (acciones)
router.delete('/admin/:username', verificarToken, soloSuperAdmin, adminController.eliminarAdmin);
router.post('/reset-password/:username', verificarToken, soloSuperAdmin, adminController.resetearPasswordAdmin);





/*router.post(
  '/importar-estudiantes',
  verificarToken,
  soloSuperAdmin,
  adminController.importarEstudiantes
);

router.get(
  '/estudiantes',
  verificarToken,
  soloSuperAdmin,
  adminController.listarEstudiantes
);*/

module.exports = router;
