
const express = require('express');

const router = express.Router();

const verificarToken = require('../middlewares/auth.middleware');

const {
    salvarConfiguracaoPix,
    buscarConfiguracaoPix
} = require('../controllers/configuracaoPix.controller');

// Rota protegida para consultar a configuração Pix
router.get('/', verificarToken, buscarConfiguracaoPix);

// Rota protegida para cadastrar ou atualizar a configuração Pix
router.put('/', verificarToken, salvarConfiguracaoPix);

module.exports = router;