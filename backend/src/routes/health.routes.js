
const express = require('express');

const router = express.Router();

const verificarToken = require('../middlewares/auth.middleware');
const { buscarPerfil } = require('../controllers/user.controller');

router.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        message: 'API Pix Fácil funcionando!'
    });
});

// Rota protegida: consultar perfil no PostgreSQL
router.get('/perfil', verificarToken, buscarPerfil);

module.exports = router;
