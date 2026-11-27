
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const path = require('path');

const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const cobrancaRoutes = require('./routes/cobranca.routes');
const configuracaoPixRoutes = require('./routes/configuracaoPix.routes');
const caixaRoutes = require('./routes/caixa.routes');

const pool = require('./config/database');
const app = express();

// Disponibilizar os arquivos do frontend
app.use(express.static(path.join(__dirname, '../../frontend')));

const PORT = process.env.PORT || 3000;

// Proteção HTTP
app.use(helmet());

// Permite receber dados JSON
app.use(express.json({ limit: '10kb' }));

// Rotas da API
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/cobrancas', cobrancaRoutes);
app.use('/api/configuracoes-pix', configuracaoPixRoutes);
app.use('/api/caixas', caixaRoutes);

// Inicialização do servidor
app.listen(PORT, () => {
    console.log(`🚀 Pix Fácil rodando na porta ${PORT}`);
});

// Verificar conexão com PostgreSQL
pool.query('SELECT NOW()')
    .then(() => {
        console.log('✅ PostgreSQL conectado com sucesso!');
    })
    .catch((erro) => {
        console.error('❌ Erro ao conectar PostgreSQL:', erro.message);
    });
