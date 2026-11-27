
// Identificar o formulário de login
const formularioLogin = document.getElementById('formLogin');

// Identificar o campo de e-mail
const campoEmail = document.getElementById('email');

// Identificar o campo de senha
const campoSenha = document.getElementById('senha');

// Identificar o espaço das mensagens
const mensagem = document.getElementById('mensagem');

// Detectar o envio do formulário
formularioLogin.addEventListener('submit', async (evento) => {

    // Impedir o recarregamento da página
    evento.preventDefault();

    // Capturar os dados digitados
    const email = campoEmail.value.trim();
    const senha = campoSenha.value;

    // Mostrar mensagem inicial
    mensagem.textContent = 'Verificando seus dados...';

    try {

        // Enviar os dados para o backend
        const resposta = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: email,
                senha: senha
            })
        });

        // Converter a resposta para JSON
        const dados = await resposta.json();

        // Verificar se o login falhou
        if (!resposta.ok) {
            mensagem.textContent =
                dados.mensagem || 'E-mail ou senha inválidos.';
            return;
        }

        // Guardar o token durante a sessão do navegador
        sessionStorage.setItem('pixFacilToken', dados.token);

        // Redirecionar para o Dashboard
        window.location.href = '/dashboard.html';

    } catch (erro) {

        console.error('Erro ao conectar com a API:', erro);

        mensagem.textContent =
            'Não foi possível conectar ao servidor.';
    }

});
