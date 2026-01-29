const express = require('express');
const router = express.Router();
const censoController = require('../controllers/censo.controller');

// Verificar estado del censo
router.get('/estado', censoController.estadoCenso);
router.get(
  '/detalle/:numero_cuenta/:campus',
  censoController.obtenerCensoDetalle
);

// Verificar si estudiante ya realizó censo
router.post('/verificar', censoController.verificarCenso);

// Crear o actualizar censo
router.post('/guardar', censoController.guardarCenso);

module.exports = router;
