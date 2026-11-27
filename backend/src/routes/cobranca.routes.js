
const express = require('express');

const router = express.Router();

const verificarToken = require('../middlewares/auth.middleware');

const {
    criarCobranca,
    listarCobrancas,
    buscarCobrancaPorId,
    atualizarStatusCobranca
} = require('../controllers/cobranca.controller');

// Rota protegida para criar cobranças
router.post('/', verificarToken, criarCobranca);

// Rota protegida para listar cobranças
router.get('/', verificarToken, listarCobrancas);

// Rota protegida para buscar uma cobrança específica
router.get('/:id', verificarToken, buscarCobrancaPorId);

// Rota protegida para atualizar o status de uma cobrança
router.patch('/:id/status', verificarToken, atualizarStatusCobranca);

module.exports = router;
