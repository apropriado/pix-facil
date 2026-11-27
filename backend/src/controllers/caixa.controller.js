
const pool = require('../config/database');


// Organizar os totais do caixa
const montarResumo = (linha) => {

    return {
        quantidadeTotal: Number(linha.quantidade_total),
        quantidadeRecebidas: Number(linha.quantidade_recebidas),
        quantidadePendentes: Number(linha.quantidade_pendentes),
        quantidadeCanceladas: Number(linha.quantidade_canceladas),

        totalRecebido: linha.total_recebido,
        totalPendente: linha.total_pendente,
        totalCancelado: linha.total_cancelado,
        totalGeral: linha.total_geral
    };

};


// Abrir um novo caixa
const abrirCaixa = async (req, res) => {

    try {

        const usuarioId = req.usuario.id;

        const caixaAberto = await pool.query(
            `SELECT id, aberto_em, status
             FROM caixas
             WHERE usuario_id = $1
               AND status = 'aberto'`,
            [usuarioId]
        );

        if (caixaAberto.rows.length > 0) {
            return res.status(409).json({
                mensagem: 'Você já possui um caixa aberto!',
                caixa: caixaAberto.rows[0]
            });
        }

        const resultado = await pool.query(
            `INSERT INTO caixas (usuario_id)
             VALUES ($1)
             RETURNING id, usuario_id, aberto_em, fechado_em, status`,
            [usuarioId]
        );

        return res.status(201).json({
            mensagem: 'Caixa aberto com sucesso!',
            caixa: resultado.rows[0]
        });

    } catch (erro) {

        console.error('Erro ao abrir caixa:', erro);

        if (erro.code === '23505') {
            return res.status(409).json({
                mensagem: 'Você já possui um caixa aberto!'
            });
        }

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};


// Consultar o caixa aberto
const buscarCaixaAberto = async (req, res) => {

    try {

        const usuarioId = req.usuario.id;

        const resultado = await pool.query(
            `SELECT
                id,
                usuario_id,
                aberto_em,
                fechado_em,
                status
             FROM caixas
             WHERE usuario_id = $1
               AND status = 'aberto'
             LIMIT 1`,
            [usuarioId]
        );

        if (resultado.rows.length === 0) {
            return res.status(200).json({
                mensagem: 'Nenhum caixa aberto no momento.',
                caixa: null
            });
        }

        return res.status(200).json({
            mensagem: 'Caixa aberto encontrado!',
            caixa: resultado.rows[0]
        });

    } catch (erro) {

        console.error('Erro ao buscar caixa aberto:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};


// Fechar o caixa
const fecharCaixa = async (req, res) => {

    const client = await pool.connect();

    let transacaoIniciada = false;

    try {

        const usuarioId = req.usuario.id;

        await client.query('BEGIN');
        transacaoIniciada = true;

        const caixa = await client.query(
            `SELECT id
             FROM caixas
             WHERE usuario_id = $1
               AND status = 'aberto'
             FOR UPDATE`,
            [usuarioId]
        );

        if (caixa.rows.length === 0) {

            await client.query('ROLLBACK');
            transacaoIniciada = false;

            return res.status(404).json({
                mensagem: 'Você não possui um caixa aberto!'
            });
        }

        const caixaId = caixa.rows[0].id;

        const pendencias = await client.query(
            `SELECT COUNT(*) AS quantidade
             FROM cobrancas
             WHERE caixa_id = $1
               AND usuario_id = $2
               AND status = 'pendente'`,
            [caixaId, usuarioId]
        );

        const quantidadePendencias = Number(
            pendencias.rows[0].quantidade
        );

        if (quantidadePendencias > 0) {

            await client.query('ROLLBACK');
            transacaoIniciada = false;

            return res.status(409).json({
                mensagem: 'Não é possível fechar o caixa enquanto existirem cobranças pendentes!',
                quantidadePendencias
            });
        }

        const resultado = await client.query(
            `UPDATE caixas
             SET status = 'fechado',
                 fechado_em = CURRENT_TIMESTAMP
             WHERE id = $1
               AND usuario_id = $2
               AND status = 'aberto'
             RETURNING
                id,
                usuario_id,
                aberto_em,
                fechado_em,
                status`,
            [caixaId, usuarioId]
        );

        await client.query('COMMIT');
        transacaoIniciada = false;

        return res.status(200).json({
            mensagem: 'Caixa fechado com sucesso!',
            caixa: resultado.rows[0]
        });

    } catch (erro) {

        if (transacaoIniciada) {
            await client.query('ROLLBACK');
        }

        console.error('Erro ao fechar caixa:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    } finally {

        client.release();

    }

};



// Consultar histórico de caixas finalizados no dia atual
const buscarHistoricoCaixas = async (req, res) => {

    try {

        const usuarioId = req.usuario.id;

        const resultado = await pool.query(
            `SELECT
                cx.id,
                cx.usuario_id,
                cx.aberto_em,
                cx.fechado_em,
                cx.status,

                COUNT(c.id)::int AS quantidade_total,

                COUNT(c.id) FILTER (
                    WHERE c.status = 'recebido'
                )::int AS quantidade_recebidas,

                COUNT(c.id) FILTER (
                    WHERE c.status = 'pendente'
                )::int AS quantidade_pendentes,

                COUNT(c.id) FILTER (
                    WHERE c.status = 'cancelado'
                )::int AS quantidade_canceladas,

                COALESCE(
                    SUM(c.valor) FILTER (
                        WHERE c.status = 'recebido'
                    ), 0
                ) AS total_recebido,

                COALESCE(
                    SUM(c.valor) FILTER (
                        WHERE c.status = 'pendente'
                    ), 0
                ) AS total_pendente,

                COALESCE(
                    SUM(c.valor) FILTER (
                        WHERE c.status = 'cancelado'
                    ), 0
                ) AS total_cancelado,

                COALESCE(SUM(c.valor), 0) AS total_geral

            FROM caixas cx

            LEFT JOIN cobrancas c
                ON c.caixa_id = cx.id
                AND c.usuario_id = cx.usuario_id

            WHERE cx.usuario_id = $1
              AND cx.status = 'fechado'
              AND (
                  cx.fechado_em AT TIME ZONE 'America/Sao_Paulo'
              )::date = (
                  CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo'
              )::date

            GROUP BY cx.id

            ORDER BY cx.fechado_em DESC`,
            [usuarioId]
        );

        const caixas = resultado.rows.map((linha) => {

            return {
                id: linha.id,
                usuario_id: linha.usuario_id,
                aberto_em: linha.aberto_em,
                fechado_em: linha.fechado_em,
                status: linha.status,
                resumo: montarResumo(linha)
            };

        });

        return res.status(200).json({
            mensagem: 'Histórico de caixas carregado com sucesso!',
            quantidadeCaixas: caixas.length,
            caixas
        });

    } catch (erro) {

        console.error('Erro ao consultar histórico de caixas:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};

// Consultar relatório individual de um caixa
const buscarRelatorioCaixa = async (req, res) => {

    try {

        const usuarioId = req.usuario.id;
        const caixaId = req.params.id;

        const resultado = await pool.query(
            `SELECT
                cx.id,
                cx.usuario_id,
                cx.aberto_em,
                cx.fechado_em,
                cx.status,

                COUNT(c.id)::int AS quantidade_total,

                COUNT(c.id) FILTER (
                    WHERE c.status = 'recebido'
                )::int AS quantidade_recebidas,

                COUNT(c.id) FILTER (
                    WHERE c.status = 'pendente'
                )::int AS quantidade_pendentes,

                COUNT(c.id) FILTER (
                    WHERE c.status = 'cancelado'
                )::int AS quantidade_canceladas,

                COALESCE(
                    SUM(c.valor) FILTER (
                        WHERE c.status = 'recebido'
                    ), 0
                ) AS total_recebido,

                COALESCE(
                    SUM(c.valor) FILTER (
                        WHERE c.status = 'pendente'
                    ), 0
                ) AS total_pendente,

                COALESCE(
                    SUM(c.valor) FILTER (
                        WHERE c.status = 'cancelado'
                    ), 0
                ) AS total_cancelado,

                COALESCE(SUM(c.valor), 0) AS total_geral

             FROM caixas cx

             LEFT JOIN cobrancas c
                ON c.caixa_id = cx.id
               AND c.usuario_id = cx.usuario_id

             WHERE cx.usuario_id = $1
               AND cx.id = $2

             GROUP BY cx.id`,
            [usuarioId, caixaId]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Caixa não encontrado.'
            });
        }

        const linha = resultado.rows[0];

        if (linha.status !== 'fechado') {
            return res.status(409).json({
                mensagem: 'O relatório definitivo só está disponível após o fechamento do caixa.'
            });
        }

        const caixa = {
            id: linha.id,
            usuario_id: linha.usuario_id,
            aberto_em: linha.aberto_em,
            fechado_em: linha.fechado_em,
            status: linha.status
        };

        return res.status(200).json({
            mensagem: 'Relatório do caixa carregado com sucesso!',
            caixa,
            resumo: montarResumo(linha)
        });

    } catch (erro) {

        console.error('Erro ao consultar relatório do caixa:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};


module.exports = {
    abrirCaixa,
    buscarCaixaAberto,
    fecharCaixa,
    buscarHistoricoCaixas,
    buscarRelatorioCaixa
};
