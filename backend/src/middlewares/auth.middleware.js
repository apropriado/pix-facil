const jwt = require('jsonwebtoken');

const verificarToken = (req, res, next) => {

    // Receber o token enviado na requisição
    const authHeader = req.headers.authorization;

    // Verificar se o token foi enviado
    if (!authHeader) {
        return res.status(401).json({
            mensagem: 'Acesso negado. Token não informado!'
        });
    }

    // Separar a palavra Bearer do token
    const partes = authHeader.split(' ');

    if (partes.length !== 2 || partes[0] !== 'Bearer') {
        return res.status(401).json({
            mensagem: 'Formato de token inválido!'
        });
    }

    const token = partes[1];

    try {

        // Validar o token
        const usuario = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Disponibilizar os dados do usuário para a rota
        req.usuario = usuario;

        // Permitir que a requisição continue
        next();

    } catch (erro) {

        return res.status(401).json({
            mensagem: 'Token inválido ou expirado!'
        });

    }

};

module.exports = verificarToken;