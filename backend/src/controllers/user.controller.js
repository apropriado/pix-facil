const pool = require('../config/database');

// Buscar dados do perfil do usuário
const buscarPerfil = async (req, res) => {

    try {

        // Identificar o usuário pelo token
        const usuarioId = req.usuario.id;

        // Buscar os dados atualizados no PostgreSQL
        const resultado = await pool.query(
            `SELECT id, nome, email, criado_em
             FROM usuarios
             WHERE id = $1`,
            [usuarioId]
        );

        // Verificar se o usuário existe
        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Usuário não encontrado!'
            });
        }

        // Retornar os dados do perfil
        return res.status(200).json({
            mensagem: 'Perfil carregado com sucesso!',
            usuario: resultado.rows[0]
        });

    } catch (erro) {

        console.error('Erro ao buscar perfil:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};

module.exports = {
    buscarPerfil
};