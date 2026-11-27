const pool = require('../config/database');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');


const cadastrarUsuario = async (req, res) => {

    try {

        // Receber os dados enviados pelo usuário
        const { nome, email, senha } = req.body;

        // Verificar se o nome é válido
        if (typeof nome !== 'string' || !nome.trim()) {
            return res.status(400).json({
                mensagem: 'Informe um nome válido!'
            });
        }

        // Verificar se o e-mail e a senha foram preenchidos corretamente
        if (
            typeof email !== 'string' ||
            !email.trim() ||
            typeof senha !== 'string' ||
            !senha
        ) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos!'
            });
        }


        // Remover espaços extras do nome
        const nomeNormalizado = nome.trim();

        // Normalizar o e-mail
        const emailNormalizado = email.trim().toLowerCase();


        // Limitar o tamanho do nome
        if (nomeNormalizado.length > 100) {
            return res.status(400).json({
                mensagem: 'O nome deve ter no máximo 100 caracteres!'
            });
        }

        // Limitar o tamanho do e-mail
        if (emailNormalizado.length > 254) {
            return res.status(400).json({
                mensagem: 'O e-mail deve ter no máximo 254 caracteres!'
            });
        }


        // Verificar se o formato do e-mail é válido
        const formatoEmailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmailValido.test(emailNormalizado)) {
          return res.status(400).json({
              mensagem: 'Informe um e-mail válido!'
          });
        }


        // Verificar se a senha possui os requisitos de segurança
        const senhaForte = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;


        // Verificar o limite de bytes aceito pelo bcrypt
        if (Buffer.byteLength(senha, 'utf8') > 72) {
            return res.status(400).json({
                mensagem: 'A senha deve ter no máximo 72 bytes!'
            });
        }


        if (typeof senha !== 'string' || !senhaForte.test(senha)) {
            return res.status(400).json({
                mensagem: 'A senha deve ter pelo menos 8 caracteres, uma letra, um número e um caractere especial!'
            });
        }


        // Verificar se o e-mail já está cadastrado
        const usuarioExistente = await pool.query(
            'SELECT id FROM usuarios WHERE email = $1',
            [emailNormalizado]
        );

        if (usuarioExistente.rows.length > 0) {
            return res.status(409).json({
                mensagem: 'Este e-mail já está cadastrado!'
            });
        }

        // Proteger a senha antes de salvar
        const senhaHash = await bcrypt.hash(senha, 12);

        // Salvar o usuário no banco de dados
        const resultado = await pool.query(
            `INSERT INTO usuarios (nome, email, senha_hash)
             VALUES ($1, $2, $3)
             RETURNING id, nome, email, criado_em`,
            [nomeNormalizado, emailNormalizado, senhaHash]
        );

        // Retornar confirmação do cadastro
        return res.status(201).json({
            mensagem: 'Usuário cadastrado com sucesso!',
            usuario: resultado.rows[0]
        });

    } catch (erro) {

        console.error('Erro ao cadastrar usuário:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};

const loginUsuario = async (req, res) => {

    try {

        // Receber os dados do login
        const { email, senha } = req.body;

        
        // Verificar se o e-mail e a senha foram preenchidos
        if (typeof email !== 'string' || !email.trim() || !senha) {
             return res.status(400).json({
                  mensagem: 'Preencha todos os campos!'
          });
        }


        // Procurar o usuário pelo e-mail
        const resultado = await pool.query(
            'SELECT * FROM usuarios WHERE email = $1',
            [email.trim().toLowerCase()]
        );

        // Verificar se o usuário existe
        if (resultado.rows.length === 0) {
            return res.status(401).json({
                mensagem: 'E-mail ou senha incorretos!'
            });
        }

        // Recuperar os dados do usuário
        const usuario = resultado.rows[0];

        // Comparar a senha com o hash armazenado
        const senhaCorreta = await bcrypt.compare(
            senha,
            usuario.senha_hash
        );

        // Verificar se a senha está correta
        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: 'E-mail ou senha incorretos!'
            });
        }

        // Gerar token de autenticação
        const token = jwt.sign(
       {
        id: usuario.id,
        email: usuario.email
          },
         process.env.JWT_SECRET,
          {
        expiresIn: '1h'
           }
        );

        // Confirmar o login
        return res.status(200).json({
         mensagem: 'Login realizado com sucesso!',
         token: token,
         usuario: {
             id: usuario.id,
             nome: usuario.nome,
             email: usuario.email
          }
        });

    } catch (erro) {

        console.error('Erro ao realizar login:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno do servidor.'
        });

    }

};

module.exports = {
    cadastrarUsuario,
    loginUsuario
};
