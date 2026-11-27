
const pool = require('../config/database');

// Salvar ou atualizar a configuração Pix do vendedor
const salvarConfiguracaoPix = async (req, res) => {

    try {

        // Verificar se existe um usuário autenticado
        if (!req.usuario || !req.usuario.id) {
            return res.status(401).json({
                mensagem: 'Usuário não autenticado.'
            });
        }

        // Receber a chave Pix enviada
        const { chave_pix } = req.body || {};

        // Identificar o vendedor pelo token
        const usuarioId = req.usuario.id;

        // Verificar se a chave foi informada corretamente
        if (
            typeof chave_pix !== 'string' ||
            !chave_pix.trim()
        ) {
            return res.status(400).json({
                mensagem: 'Informe uma chave Pix válida!'
            });
        }

        // Remover espaços desnecessários
        const chavePix = chave_pix.trim();

        // Limitar o tamanho da chave
        if (chavePix.length > 255) {
            return res.status(400).json({
                mensagem: 'A chave Pix não pode ultrapassar 255 caracteres.'
            });
        }

        // Validar o formato de e-mail
        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(chavePix)) {
            return res.status(400).json({
                mensagem: 'Informe um e-mail válido como chave Pix!'
            });
        }

        // Salvar ou atualizar a configuração Pix no PostgreSQL
        const resultado = await pool.query(
            `INSERT INTO configuracoes_pix
                (usuario_id, tipo_chave, chave_pix)
             VALUES ($1, $2, $3)
             ON CONFLICT (usuario_id)
             DO UPDATE SET
                tipo_chave = EXCLUDED.tipo_chave,
                chave_pix = EXCLUDED.chave_pix,
                atualizado_em = CURRENT_TIMESTAMP
             RETURNING id, usuario_id, tipo_chave, chave_pix, criado_em, atualizado_em`,
            [usuarioId, 'email', chavePix]
        );

        // Retornar a configuração salva
        return res.status(200).json({
            mensagem: 'Configuração Pix salva com sucesso!',
            configuracao: resultado.rows[0]
        });

    } catch (erro) {

        // Registrar o erro no terminal
        console.error('Erro ao salvar configuração Pix:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};

// Buscar configuração Pix do vendedor autenticado
const buscarConfiguracaoPix = async (req, res) => {

    try {

        // Verificar se existe um usuário autenticado
        if (!req.usuario || !req.usuario.id) {
            return res.status(401).json({
                mensagem: 'Usuário não autenticado.'
            });
        }

        // Identificar o vendedor pelo token
        const usuarioId = req.usuario.id;

        // Buscar a configuração Pix do usuário
        const resultado = await pool.query(
            `SELECT id, usuario_id, tipo_chave, chave_pix, criado_em, atualizado_em
             FROM configuracoes_pix
             WHERE usuario_id = $1`,
            [usuarioId]
        );

        // Verificar se existe configuração cadastrada
        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Nenhuma chave Pix cadastrada.'
            });
        }

        // Retornar a configuração encontrada
        return res.status(200).json({
            mensagem: 'Configuração Pix carregada com sucesso!',
            configuracao: resultado.rows[0]
        });

    } catch (erro) {

        // Registrar o erro no terminal
        console.error('Erro ao buscar configuração Pix:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};

// Exportar funções para utilização nas rotas
module.exports = {
    salvarConfiguracaoPix,
    buscarConfiguracaoPix
};