const express = require('express');

const router = express.Router();

const {
    cadastrarUsuario,
    loginUsuario
} = require('../controllers/auth.controller');

// Rota para cadastrar usuários
router.post('/cadastro', cadastrarUsuario);

// Rota para realizar login
router.post('/login', loginUsuario);

module.exports = router;