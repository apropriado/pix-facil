
// Identificar o formulário de cadastro
const formularioCadastro = document.getElementById('formCadastro');

// Identificar os campos
const campoNome = document.getElementById('nome');
const campoEmail = document.getElementById('email');
const campoSenha = document.getElementById('senha');
const campoConfirmarSenha = document.getElementById('confirmarSenha');

// Identificar a mensagem e o botão
const mensagemCadastro = document.getElementById('mensagemCadastro');
const botaoCadastro = document.getElementById('btnCadastro');

// Detectar o envio do formulário
formularioCadastro.addEventListener('submit', async (evento) => {

    // Impedir o recarregamento da página
    evento.preventDefault();

    // Capturar os dados digitados
    const nome = campoNome.value.trim();
    const email = campoEmail.value.trim();
    const senha = campoSenha.value;
    const confirmarSenha = campoConfirmarSenha.value;

    // Verificar se as senhas são iguais
    if (senha !== confirmarSenha) {
        mensagemCadastro.textContent = 'As senhas não são iguais!';
        return;
    }

    // Mostrar mensagem inicial
    mensagemCadastro.textContent = 'Criando sua conta...';

    // Evitar vários envios ao mesmo tempo
    botaoCadastro.disabled = true;
    botaoCadastro.textContent = 'Cadastrando...';

    try {

        // Enviar os dados para o backend
        const resposta = await fetch('/api/auth/cadastro', {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                nome: nome,
                email: email,
                senha: senha
            })
        });

        // Converter a resposta para JSON
        const dados = await resposta.json();

        // Verificar se o cadastro falhou
        if (!resposta.ok) {
            mensagemCadastro.textContent =
                dados.mensagem || 'Não foi possível criar sua conta.';

            return;
        }

        // Confirmar o cadastro
        mensagemCadastro.textContent =
            'Conta criada com sucesso! Redirecionando para o login...';

        // Redirecionar para o login após 2 segundos
        setTimeout(() => {
            window.location.href = '/';
        }, 2000);

    } catch (erro) {

        console.error('Erro ao cadastrar usuário:', erro);

        mensagemCadastro.textContent =
            'Não foi possível conectar ao servidor.';

    } finally {

        // Reativar o botão se ainda estivermos nesta página
        botaoCadastro.disabled = false;
        botaoCadastro.textContent = 'Criar minha conta';

    }

});
