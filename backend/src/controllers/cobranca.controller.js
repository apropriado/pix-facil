
const pool = require('../config/database');
const QRCode = require('qrcode');
const crypto = require('crypto');

// Montar um campo no padrão EMV/BR Code
function campoPix(id, valor) {
    const conteudo = String(valor);
    const tamanho = String(conteudo.length).padStart(2, '0');

    return `${id}${tamanho}${conteudo}`;
}

// Calcular CRC16 do código Pix
function calcularCRC16(texto) {

    let crc = 0xFFFF;

    for (let i = 0; i < texto.length; i++) {

        crc ^= texto.charCodeAt(i) << 8;

        for (let j = 0; j < 8; j++) {

            if (crc & 0x8000) {
                crc = (crc << 1) ^ 0x1021;
            } else {
                crc <<= 1;
            }

            crc &= 0xFFFF;
        }
    }

    return crc.toString(16).toUpperCase().padStart(4, '0');
}

// Gerar o código Pix Copia e Cola
function gerarCodigoPix(chavePix, valor) {

    const identificacao = campoPix('00', 'br.gov.bcb.pix') +
        campoPix('01', chavePix);

    const dadosLoja = campoPix('26', identificacao);

    const valorFormatado = Number(valor).toFixed(2);

    const identificacaoAdicional = campoPix(
        '62',
        campoPix('05', crypto.randomBytes(12).toString('hex').toUpperCase())
    );

    const codigoSemCRC =
        campoPix('00', '01') +
        campoPix('01', '12') +
        dadosLoja +
        campoPix('52', '0000') +
        campoPix('53', '986') +
        campoPix('54', valorFormatado) +
        campoPix('58', 'BR') +
        campoPix('59', 'PIX FACIL') +
        campoPix('60', 'SENTO-SE') +
        identificacaoAdicional +
        '6304';

    return codigoSemCRC + calcularCRC16(codigoSemCRC);
}


// Criar uma nova cobrança
const criarCobranca = async (req, res) => {

    const client = await pool.connect();

    let transacaoIniciada = false;

    try {

        const { valor, descricao } = req.body;

        const usuarioId = req.usuario.id;

        // Validar o valor da cobrança
        if (
            valor === undefined ||
            valor === null ||
            valor === '' ||
            !Number.isFinite(Number(valor)) ||
            Number(valor) <= 0
        ) {
            return res.status(400).json({
                mensagem: 'Informe um valor válido para a cobrança!'
            });
        }

        // Iniciar transação
        await client.query('BEGIN');
        transacaoIniciada = true;

        // Procurar e bloquear o caixa aberto
        const caixa = await client.query(
            `SELECT id
             FROM caixas
             WHERE usuario_id = $1
               AND status = 'aberto'
             FOR UPDATE`,
            [usuarioId]
        );

        // Verificar se existe um caixa aberto
        if (caixa.rows.length === 0) {

            await client.query('ROLLBACK');
            transacaoIniciada = false;

            return res.status(409).json({
                mensagem: 'Abra um caixa antes de criar uma cobrança!'
            });
        }

        const caixaId = caixa.rows[0].id;

        // Buscar a chave Pix do vendedor
        const configuracao = await client.query(
            `SELECT chave_pix
             FROM configuracoes_pix
             WHERE usuario_id = $1`,
            [usuarioId]
        );

        if (configuracao.rows.length === 0) {

            await client.query('ROLLBACK');
            transacaoIniciada = false;

            return res.status(400).json({
                mensagem: 'Cadastre sua chave Pix antes de criar uma cobrança!'
            });
        }

        const chavePix = configuracao.rows[0].chave_pix;

        // Gerar o código Pix
        const codigoPix = gerarCodigoPix(chavePix, Number(valor));

        // Gerar a imagem do QR Code
        const qrCode = await QRCode.toDataURL(codigoPix, {
            errorCorrectionLevel: 'M',
            margin: 2,
            width: 300
        });

        // Salvar cobrança vinculada ao caixa aberto
        const resultado = await client.query(
            `INSERT INTO cobrancas (
                usuario_id,
                caixa_id,
                valor,
                descricao,
                qr_code,
                codigo_pix
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING
                id,
                usuario_id,
                caixa_id,
                valor,
                descricao,
                status,
                criado_em,
                qr_code,
                codigo_pix`,
            [
                usuarioId,
                caixaId,
                Number(valor),
                descricao || null,
                qrCode,
                codigoPix
            ]
        );

        await client.query('COMMIT');
        transacaoIniciada = false;

        return res.status(201).json({
            mensagem: 'Cobrança criada com sucesso!',
            cobranca: resultado.rows[0]
        });

    } catch (erro) {

        if (transacaoIniciada) {
            await client.query('ROLLBACK');
        }

        console.error('Erro ao criar cobrança:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    } finally {

        client.release();

    }

};


// Listar somente as cobranças do caixa aberto
const listarCobrancas = async (req, res) => {

    try {

        const usuarioId = req.usuario.id;

        const resultado = await pool.query(
            `SELECT
                id,
                caixa_id,
                valor,
                descricao,
                status,
                criado_em,
                qr_code,
                codigo_pix
             FROM cobrancas
             WHERE usuario_id = $1
               AND caixa_id = (
                   SELECT id
                   FROM caixas
                   WHERE usuario_id = $1
                     AND status = 'aberto'
                   LIMIT 1
               )
             ORDER BY criado_em DESC`,
            [usuarioId]
        );

        return res.status(200).json({
            mensagem: 'Cobranças do caixa atual carregadas com sucesso!',
            cobrancas: resultado.rows
        });

    } catch (erro) {

        console.error('Erro ao listar cobranças:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};


// Buscar uma cobrança específica do caixa aberto
const buscarCobrancaPorId = async (req, res) => {

    try {

        const { id } = req.params;

        const usuarioId = req.usuario.id;

        const resultado = await pool.query(
            `SELECT
                c.id,
                c.caixa_id,
                c.valor,
                c.descricao,
                c.status,
                c.criado_em,
                c.qr_code,
                c.codigo_pix
             FROM cobrancas c
             INNER JOIN caixas cx
                ON cx.id = c.caixa_id
             WHERE c.id = $1
               AND c.usuario_id = $2
               AND cx.status = 'aberto'`,
            [id, usuarioId]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                mensagem: 'Cobrança não encontrada no caixa atual!'
            });
        }

        return res.status(200).json({
            mensagem: 'Cobrança encontrada com sucesso!',
            cobranca: resultado.rows[0]
        });

    } catch (erro) {

        console.error('Erro ao buscar cobrança:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};


// Atualizar o status de uma cobrança
const atualizarStatusCobranca = async (req, res) => {

    const client = await pool.connect();

    let transacaoIniciada = false;

    try {

        const { id } = req.params;

        const { status } = req.body;

        const usuarioId = req.usuario.id;

        if (!['recebido', 'cancelado'].includes(status)) {
            return res.status(400).json({
                mensagem: 'Status inválido! Utilize recebido ou cancelado.'
            });
        }

        await client.query('BEGIN');
        transacaoIniciada = true;

        // Buscar e bloquear a cobrança e seu caixa
        const verificacao = await client.query(
            `SELECT
                c.id,
                c.status AS status_cobranca,
                c.caixa_id,
                cx.status AS status_caixa
             FROM cobrancas c
             INNER JOIN caixas cx
                ON cx.id = c.caixa_id
             WHERE c.id = $1
               AND c.usuario_id = $2
             FOR UPDATE OF cx, c`,
            [id, usuarioId]
        );

        if (verificacao.rows.length === 0) {

            await client.query('ROLLBACK');
            transacaoIniciada = false;

            return res.status(404).json({
                mensagem: 'Cobrança não encontrada!'
            });
        }

        const cobranca = verificacao.rows[0];

        // Impedir alterações em caixas fechados
        if (cobranca.status_caixa !== 'aberto') {

            await client.query('ROLLBACK');
            transacaoIniciada = false;

            return res.status(409).json({
                mensagem: 'Não é possível alterar uma cobrança de um caixa fechado!'
            });
        }

        // Impedir alterações em cobranças finalizadas
        if (cobranca.status_cobranca !== 'pendente') {

            await client.query('ROLLBACK');
            transacaoIniciada = false;

            return res.status(409).json({
                mensagem: 'Esta cobrança já foi finalizada e não pode ser alterada novamente!'
            });
        }

        // Atualizar o status
        const resultado = await client.query(
            `UPDATE cobrancas
             SET status = $1
             WHERE id = $2
               AND usuario_id = $3
               AND caixa_id = $4
               AND status = 'pendente'
             RETURNING
                id,
                caixa_id,
                valor,
                descricao,
                status,
                criado_em`,
            [status, id, usuarioId, cobranca.caixa_id]
        );

        await client.query('COMMIT');
        transacaoIniciada = false;

        return res.status(200).json({
            mensagem: 'Status da cobrança atualizado com sucesso!',
            cobranca: resultado.rows[0]
        });

    } catch (erro) {

        if (transacaoIniciada) {
            await client.query('ROLLBACK');
        }

        console.error('Erro ao atualizar cobrança:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    } finally {

        client.release();

    }

};


module.exports = {
    criarCobranca,
    listarCobrancas,
    buscarCobrancaPorId,
    atualizarStatusCobranca
};
