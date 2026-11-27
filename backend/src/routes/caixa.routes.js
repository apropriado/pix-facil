
const express = require('express');

const router = express.Router();

const verificarToken = require('../middlewares/auth.middleware');

const {
    abrirCaixa,
    buscarCaixaAberto,
    fecharCaixa,
    buscarHistoricoCaixas,
    buscarRelatorioCaixa
} = require('../controllers/caixa.controller');

// Rota protegida para abrir um caixa
router.post('/abrir', verificarToken, abrirCaixa);

// Rota protegida para consultar o caixa aberto
router.get('/aberto', verificarToken, buscarCaixaAberto);

// Rota protegida para fechar o caixa
router.patch('/fechar', verificarToken, fecharCaixa);

// Rota protegida para consultar o histórico dos caixas
router.get('/historico', verificarToken, buscarHistoricoCaixas);

// Rota protegida para consultar o relatório de um caixa
router.get('/:id/relatorio', verificarToken, buscarRelatorioCaixa);

module.exports = router;
