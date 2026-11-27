// Recuperar o token salvo durante o login
const token = sessionStorage.getItem('pixFacilToken');

// Identificar a cobrança atualmente exibida no modal
let cobrancaModalId = null;

// Guardar os QR Codes gerados ou recuperados do banco
const cobrancasPixCache = new Map();

// Guardar as informações do caixa atualmente aberto
let caixaAtual = null;

// Verificar se existe um token
if (!token) {
    window.location.href = '/';
}

// Verificar autenticação
function verificarAutenticacao(resposta) {
    if (resposta.status === 401) {
        sessionStorage.removeItem('pixFacilToken');
        window.location.href = '/';
        return true;
    }

    return false;
}

// ==========================================
// CONTROLE DE CAIXA
// ==========================================

// Consultar se existe um caixa aberto
async function carregarCaixaAberto() {
    const status = document.querySelector('#caixaStatus');
    const detalhes = document.querySelector('#caixaDetalhes');
    const botaoAbrir = document.querySelector('#btnAbrirCaixa');
    const botaoFechar = document.querySelector('#btnFecharCaixa');
    const mensagem = document.querySelector('#mensagemCaixa');

    try {
        const resposta = await fetch('/api/caixas/aberto', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (verificarAutenticacao(resposta)) return;

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || 'Erro ao consultar o caixa.');
        }

        caixaAtual = dados.caixa || null;

        if (caixaAtual) {
            status.textContent = 'ABERTO';
            detalhes.textContent =
                `Caixa aberto em: ${new Date(caixaAtual.aberto_em).toLocaleString('pt-BR')}`;

            botaoAbrir.hidden = true;
            botaoFechar.hidden = false;
        } else {
            status.textContent = 'FECHADO';
            detalhes.textContent =
                'Nenhum caixa aberto. Abra um caixa para começar a registrar vendas.';

            botaoAbrir.hidden = false;
            botaoFechar.hidden = true;
        }

        mensagem.textContent = '';

    } catch (erro) {
        console.error('Erro ao consultar caixa:', erro);

        status.textContent = 'Indisponível';
        detalhes.textContent = 'Não foi possível consultar a situação do caixa.';
        mensagem.textContent = erro.message;

        botaoAbrir.hidden = true;
        botaoFechar.hidden = true;
    }
}

// Abrir um novo caixa
async function abrirCaixa() {
    const botao = document.querySelector('#btnAbrirCaixa');
    const mensagem = document.querySelector('#mensagemCaixa');

    botao.disabled = true;
    mensagem.textContent = 'Abrindo caixa...';

    try {
        const resposta = await fetch('/api/caixas/abrir', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (verificarAutenticacao(resposta)) return;

        const dados = await resposta.json();

        if (!resposta.ok) {
            mensagem.textContent =
                dados.mensagem || 'Não foi possível abrir o caixa.';
            return;
        }

        mensagem.textContent =
            dados.mensagem || 'Caixa aberto com sucesso!';

        await carregarCaixaAberto();
        await carregarCobrancas();
        await carregarHistoricoCaixas();

    } catch (erro) {
        console.error('Erro ao abrir caixa:', erro);
        mensagem.textContent = 'Erro de conexão ao abrir o caixa.';

    } finally {
        botao.disabled = false;
    }
}

// Fechar o caixa atual
async function fecharCaixa() {
    const botao = document.querySelector('#btnFecharCaixa');
    const mensagem = document.querySelector('#mensagemCaixa');

    const confirmacao = window.confirm(
        'Tem certeza de que deseja fechar o caixa atual?'
    );

    if (!confirmacao) return;

    botao.disabled = true;
    mensagem.textContent = 'Fechando caixa...';

    try {
        const resposta = await fetch('/api/caixas/fechar', {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (verificarAutenticacao(resposta)) return;

        const dados = await resposta.json();

        if (!resposta.ok) {
            if (resposta.status === 409) {
                mensagem.textContent =
                    dados.mensagem ||
                    'Existem cobranças pendentes. Receba ou cancele essas cobranças antes de fechar o caixa.';

                return;
            }

            mensagem.textContent =
                dados.mensagem || 'Não foi possível fechar o caixa.';

            return;
        }

        mensagem.textContent =
            dados.mensagem || 'Caixa fechado com sucesso!';

        await carregarCaixaAberto();
        await carregarCobrancas();
        await carregarHistoricoCaixas();

    } catch (erro) {
        console.error('Erro ao fechar caixa:', erro);
        mensagem.textContent = 'Erro de conexão ao fechar o caixa.';

    } finally {
        botao.disabled = false;
    }
}

// Conectar os botões do controle de caixa
document.querySelector('#btnAbrirCaixa')
    .addEventListener('click', abrirCaixa);

document.querySelector('#btnFecharCaixa')
    .addEventListener('click', fecharCaixa);


// ==========================================
// HISTÓRICO DE CAIXAS
// ==========================================

async function carregarHistoricoCaixas() {
    const areaHistorico = document.querySelector('#listaHistoricoCaixas');

    areaHistorico.textContent = 'Carregando histórico de caixas...';

    try {
        const resposta = await fetch('/api/caixas/historico', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (verificarAutenticacao(resposta)) return;

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                dados.mensagem || 'Erro ao carregar histórico de caixas.'
            );
        }

        areaHistorico.replaceChildren();

        if (dados.caixas.length === 0) {
            areaHistorico.textContent = 'Nenhum caixa foi registrado ainda.';
            return;
        }

        dados.caixas.forEach((caixa) => {
            const cartao = document.createElement('div');
            cartao.className = 'caixa-historico-card';

            const titulo = document.createElement('h3');
            titulo.textContent = `Caixa ${caixa.status === 'aberto' ? 'atual' : 'finalizado'}`;

            const abertura = document.createElement('p');
            abertura.textContent =
                `Abertura: ${new Date(caixa.aberto_em).toLocaleString('pt-BR')}`;

            const fechamento = document.createElement('p');

            fechamento.textContent = caixa.fechado_em
                ? `Fechamento: ${new Date(caixa.fechado_em).toLocaleString('pt-BR')}`
                : 'Fechamento: ainda não realizado';

            const resumo = caixa.resumo;

            const vendas = document.createElement('p');
            vendas.textContent =
                `Quantidade de vendas: ${resumo.quantidadeTotal}`;

            const recebidas = document.createElement('p');
            recebidas.textContent =
                `Vendas recebidas: ${resumo.quantidadeRecebidas}`;

            const totalRecebido = document.createElement('p');
            totalRecebido.textContent =
                `Total recebido: ${Number(resumo.totalRecebido).toLocaleString('pt-BR', {
                    style: 'currency',
                    currency: 'BRL'
                })}`;

            cartao.append(
                titulo,
                abertura,
                fechamento,
                vendas,
                recebidas,
                totalRecebido
            );

            if (caixa.status === 'fechado') {
                const botaoRelatorio = document.createElement('button');

                botaoRelatorio.type = 'button';
                botaoRelatorio.className = 'btn-secondary';
                botaoRelatorio.textContent = 'Ver relatório';

                botaoRelatorio.addEventListener('click', () => {
                    carregarRelatorioCaixa(caixa.id);
                });

                cartao.appendChild(botaoRelatorio);
            }

            areaHistorico.appendChild(cartao);
        });

    } catch (erro) {
        console.error('Erro ao carregar histórico de caixas:', erro);

        areaHistorico.textContent =
            'Não foi possível carregar o histórico de caixas.';
    }
}


// ==========================================
// RELATÓRIO INDIVIDUAL DO CAIXA
// ==========================================

// Fechar o modal do relatório
function fecharModalRelatorio() {
    const modal = document.querySelector('#modalRelatorioCaixa');

    modal.hidden = true;
    document.body.classList.remove('modal-aberto');
}

// Carregar e exibir o relatório de um caixa fechado
async function carregarRelatorioCaixa(id) {
    const modal = document.querySelector('#modalRelatorioCaixa');
    const conteudo = document.querySelector('#conteudoRelatorioCaixa');

    conteudo.textContent = 'Carregando relatório...';
    modal.hidden = false;
    document.body.classList.add('modal-aberto');

    try {
        const resposta = await fetch(
            `/api/caixas/${encodeURIComponent(id)}/relatorio`,
            {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }
        );

        if (verificarAutenticacao(resposta)) {
            fecharModalRelatorio();
            return;
        }

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                dados.mensagem || 'Não foi possível carregar o relatório.'
            );
        }

        const caixa = dados.caixa;
        const resumo = dados.resumo;

        const formatarMoeda = (valor) => {
            return Number(valor || 0).toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL'
            });
        };

        const formatarData = (data) => {
            return data
                ? new Date(data).toLocaleString('pt-BR')
                : 'Não informado';
        };

        // Criar um item de informação com título e valor
        const criarItem = (classe, titulo, valor) => {
            const item = document.createElement('div');
            item.className = classe;

            const legenda = document.createElement('span');
            legenda.textContent = titulo;

            const resultado = document.createElement('strong');
            resultado.textContent = valor;

            item.append(legenda, resultado);

            return item;
        };

        conteudo.replaceChildren();

        // Datas de abertura e fechamento
        const datas = document.createElement('div');
        datas.className = 'relatorio-datas';

        datas.append(
            criarItem(
                'relatorio-data-item',
                'Abertura do caixa',
                formatarData(caixa.aberto_em)
            ),
            criarItem(
                'relatorio-data-item',
                'Fechamento do caixa',
                formatarData(caixa.fechado_em)
            )
        );

        // Quantidades e valores por situação
        const indicadores = document.createElement('div');
        indicadores.className = 'relatorio-indicadores';

        indicadores.append(
            criarItem(
                'relatorio-indicador',
                'Quantidade de vendas',
                String(resumo.quantidadeTotal ?? 0)
            ),
            criarItem(
                'relatorio-indicador',
                'Vendas recebidas',
                String(resumo.quantidadeRecebidas ?? 0)
            ),
            criarItem(
                'relatorio-indicador',
                'Vendas pendentes',
                String(resumo.quantidadePendentes ?? 0)
            ),
            criarItem(
                'relatorio-indicador',
                'Vendas canceladas',
                String(resumo.quantidadeCanceladas ?? 0)
            ),
            criarItem(
                'relatorio-indicador',
                'Total recebido',
                formatarMoeda(resumo.totalRecebido)
            ),
            criarItem(
                'relatorio-indicador',
                'Total pendente',
                formatarMoeda(resumo.totalPendente)
            ),
            criarItem(
                'relatorio-indicador',
                'Total cancelado',
                formatarMoeda(resumo.totalCancelado)
            ),
            criarItem(
                'relatorio-indicador total-geral',
                'Total geral das cobranças',
                formatarMoeda(resumo.totalGeral)
            )
        );

        conteudo.append(datas, indicadores);

    } catch (erro) {
        console.error('Erro ao carregar relatório do caixa:', erro);
        conteudo.textContent =
            erro.message || 'Não foi possível carregar o relatório do caixa.';
    }
}

// Botões para fechar o relatório
document.querySelector('#btnFecharRelatorio')
    .addEventListener('click', fecharModalRelatorio);

document.querySelector('#btnFecharRelatorioRodape')
    .addEventListener('click', fecharModalRelatorio);

// Fechar ao clicar no fundo escurecido
document.querySelector('#modalRelatorioCaixa')
    .addEventListener('click', (evento) => {
        if (evento.target.id === 'modalRelatorioCaixa') {
            fecharModalRelatorio();
        }
    });

// Imprimir somente o relatório aberto
document.querySelector('#btnImprimirRelatorio')
    .addEventListener('click', () => {
        window.print();
    });


// ==========================================
// CONFIGURAÇÃO DA CHAVE PIX
// ==========================================

async function carregarConfiguracaoPix() {
    const campoChave = document.querySelector('#chavePix');
    const mensagem = document.querySelector('#mensagemPix');
    const chaveAtual = document.querySelector('#chavePixAtual');

    try {
        const resposta = await fetch('/api/configuracoes-pix', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (verificarAutenticacao(resposta)) return;

        const dados = await resposta.json();

        if (resposta.status === 404) {
            mensagem.textContent = 'Você ainda não cadastrou uma chave Pix.';
            chaveAtual.textContent = '';
            return;
        }

        if (!resposta.ok) {
            mensagem.textContent =
                dados.mensagem || 'Erro ao carregar chave Pix.';
            return;
        }

        campoChave.value = dados.configuracao.chave_pix;

        chaveAtual.textContent =
            `Chave Pix cadastrada: ${dados.configuracao.chave_pix}`;

        mensagem.textContent = 'Sua chave Pix foi carregada com sucesso!';

    } catch (erro) {
        console.error('Erro ao carregar configuração Pix:', erro);
        mensagem.textContent = 'Erro de conexão ao carregar chave Pix.';
    }
}

// Salvar ou atualizar chave Pix
async function salvarConfiguracaoPix() {
    const campoChave = document.querySelector('#chavePix');
    const mensagem = document.querySelector('#mensagemPix');
    const chaveAtual = document.querySelector('#chavePixAtual');
    const botao = document.querySelector('#btnSalvarChavePix');

    const chavePix = campoChave.value.trim();

    if (!chavePix) {
        mensagem.textContent = 'Informe sua chave Pix.';
        return;
    }

    if (campoChave.validity.typeMismatch) {
        mensagem.textContent = 'Informe um e-mail válido.';
        return;
    }

    botao.disabled = true;
    mensagem.textContent = 'Salvando chave Pix...';

    try {
        const resposta = await fetch('/api/configuracoes-pix', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                chave_pix: chavePix
            })
        });

        if (verificarAutenticacao(resposta)) return;

        const dados = await resposta.json();

        if (!resposta.ok) {
            mensagem.textContent =
                dados.mensagem || 'Não foi possível salvar a chave Pix.';
            return;
        }

        mensagem.textContent = dados.mensagem;

        chaveAtual.textContent =
            `Chave Pix cadastrada: ${dados.configuracao.chave_pix}`;

        campoChave.value = dados.configuracao.chave_pix;

    } catch (erro) {
        console.error('Erro ao salvar configuração Pix:', erro);
        mensagem.textContent = 'Erro de conexão com o servidor.';

    } finally {
        botao.disabled = false;
    }
}

document.querySelector('#btnSalvarChavePix')
    .addEventListener('click', salvarConfiguracaoPix);

// ==========================================
// FECHAR MODAL PIX
// ==========================================

function fecharModalPix(limpar = false) {
    const resultadoPix = document.querySelector('#resultadoPix');

    resultadoPix.hidden = true;
    document.body.classList.remove('modal-aberto');

    if (limpar) {
        const imagemQRCode = document.querySelector('#imagemQRCode');
        const codigoPix = document.querySelector('#codigoPix');
        const mensagemCopiar = document.querySelector('#mensagemCopiarPix');
        const valorModal = document.querySelector('#valorModalPix');
        const descricaoModal = document.querySelector('#descricaoModalPix');

        imagemQRCode.removeAttribute('src');
        codigoPix.value = '';
        mensagemCopiar.textContent = '';
        valorModal.textContent = '';
        descricaoModal.textContent = '';

        cobrancaModalId = null;
    }
}

// ==========================================
// EXIBIR QR CODE PIX NO MODAL
// ==========================================

function exibirQRCode(cobranca) {
    const resultadoPix = document.querySelector('#resultadoPix');
    const imagemQRCode = document.querySelector('#imagemQRCode');
    const codigoPix = document.querySelector('#codigoPix');
    const mensagemCopiar = document.querySelector('#mensagemCopiarPix');
    const valorModal = document.querySelector('#valorModalPix');
    const descricaoModal = document.querySelector('#descricaoModalPix');

    if (!cobranca.qr_code || !cobranca.codigo_pix) {
        return false;
    }

    cobrancaModalId = cobranca.id;

    // Guardar os dados para permitir reabrir o QR Code
    cobrancasPixCache.set(String(cobranca.id), cobranca);

    imagemQRCode.src = cobranca.qr_code;
    codigoPix.value = cobranca.codigo_pix;

    valorModal.textContent = Number(cobranca.valor).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });

    descricaoModal.textContent =
        cobranca.descricao || 'Cobrança Pix';

    mensagemCopiar.textContent = '';

    // Mostrar os botões de ação
    document.querySelector('#btnModalRecebido').hidden = false;
    document.querySelector('#btnModalCancelar').hidden = false;

    resultadoPix.hidden = false;
    document.body.classList.add('modal-aberto');

    return true;
}

// ==========================================
// CONTROLES DE FECHAMENTO DO MODAL
// ==========================================

document.querySelector('#btnFecharPix')
    .addEventListener('click', () => fecharModalPix());

document.querySelector('#btnFecharPixRodape')
    .addEventListener('click', () => fecharModalPix());

document.querySelector('#resultadoPix')
    .addEventListener('click', (evento) => {
        if (evento.target.id === 'resultadoPix') {
            fecharModalPix();
        }
    });

document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') {
        const modalRelatorio = document.querySelector('#modalRelatorioCaixa');
        const modalPix = document.querySelector('#resultadoPix');

        if (!modalRelatorio.hidden) {
            fecharModalRelatorio();
        } else if (!modalPix.hidden) {
            fecharModalPix();
        }
    }
});

// ==========================================
// COPIAR CÓDIGO PIX
// ==========================================

async function copiarCodigoPix() {
    const codigoPix = document.querySelector('#codigoPix');
    const mensagem = document.querySelector('#mensagemCopiarPix');
    const botao = document.querySelector('#btnCopiarPix');

    if (!codigoPix.value) {
        mensagem.textContent = 'Nenhum código Pix disponível.';
        return;
    }

    botao.disabled = true;

    try {
        await navigator.clipboard.writeText(codigoPix.value);
        mensagem.textContent = 'Código Pix copiado com sucesso!';

    } catch (erro) {
        console.error('Erro ao copiar código Pix:', erro);

        mensagem.textContent =
            'Não foi possível copiar automaticamente. Selecione e copie o código.';

    } finally {
        botao.disabled = false;
    }
}

document.querySelector('#btnCopiarPix')
    .addEventListener('click', copiarCodigoPix);

// ==========================================
// ATUALIZAR STATUS DA COBRANÇA
// ==========================================

async function atualizarStatusCobranca(id, novoStatus, botao) {
    const confirmacao = novoStatus === 'recebido'
        ? 'Confirma que o pagamento caiu na sua conta? Confira seu aplicativo bancário antes de confirmar.'
        : 'Tem certeza de que deseja cancelar esta cobrança?';

    if (!window.confirm(confirmacao)) {
        return;
    }

    botao.disabled = true;

    try {
        const resposta = await fetch(`/api/cobrancas/${id}/status`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                status: novoStatus
            })
        });

        if (verificarAutenticacao(resposta)) return;

        const dados = await resposta.json();

        if (!resposta.ok) {
            window.alert(
                dados.mensagem || 'Não foi possível atualizar a cobrança.'
            );
            return;
        }

        // Remover o QR Code da memória após finalizar a cobrança
        cobrancasPixCache.delete(String(id));

        // Fechar e limpar o modal se ele pertencer a esta cobrança
        if (String(cobrancaModalId) === String(id)) {
            fecharModalPix(true);
        }

        window.alert(dados.mensagem);

        // Atualizar cobranças e indicadores
        await carregarCobrancas();

    } catch (erro) {
        console.error('Erro ao atualizar cobrança:', erro);
        window.alert('Erro de conexão ao atualizar a cobrança.');

    } finally {
        botao.disabled = false;
    }
}

// ==========================================
// BOTÕES DE AÇÃO DENTRO DO MODAL
// ==========================================

document.querySelector('#btnModalRecebido')
    .addEventListener('click', () => {
        if (!cobrancaModalId) return;

        atualizarStatusCobranca(
            cobrancaModalId,
            'recebido',
            document.querySelector('#btnModalRecebido')
        );
    });

document.querySelector('#btnModalCancelar')
    .addEventListener('click', () => {
        if (!cobrancaModalId) return;

        atualizarStatusCobranca(
            cobrancaModalId,
            'cancelado',
            document.querySelector('#btnModalCancelar')
        );
    });

// ==========================================
// CARREGAR COBRANÇAS
// ==========================================

async function carregarCobrancas() {
    try {
        const resposta = await fetch('/api/cobrancas', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (verificarAutenticacao(resposta)) return;

        if (!resposta.ok) {
            console.error('Erro ao carregar cobranças!');
            return;
        }

        const dados = await resposta.json();


        // Recuperar os QR Codes persistidos no PostgreSQL
        cobrancasPixCache.clear();

        dados.cobrancas.forEach((cobranca) => {
            if (cobranca.qr_code && cobranca.codigo_pix) {
                cobrancasPixCache.set(
                    String(cobranca.id),
                    cobranca
                );
            }
        });

        const valorRecebido = dados.cobrancas
            .filter(cobranca => cobranca.status === 'recebido')
            .reduce((total, cobranca) => total + Number(cobranca.valor), 0);

        const quantidadePendente = dados.cobrancas
            .filter(cobranca => cobranca.status === 'pendente')
            .length;

        const quantidadeVendas = dados.cobrancas
            .filter(cobranca => cobranca.status !== 'cancelado')
            .length;

        document.querySelector('#totalRecebido').textContent =
            valorRecebido.toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL'
            });

        document.querySelector('#totalPendente').textContent =
            quantidadePendente;

        document.querySelector('#totalVendas').textContent =
            quantidadeVendas;

        const areaCobrancas = document.querySelector('.dashboard-content');

        areaCobrancas.replaceChildren();

        if (dados.cobrancas.length === 0) {
            areaCobrancas.textContent = caixaAtual
                ? 'Este caixa ainda não possui cobranças.'
                : 'Abra um caixa para começar a registrar cobranças.';

            return;
        }

        dados.cobrancas.forEach((cobranca) => {
            const cartao = document.createElement('div');
            cartao.className = 'cobranca-card';

            const valor = document.createElement('h3');

            valor.textContent = Number(cobranca.valor).toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL'
            });

            const descricao = document.createElement('p');
            descricao.textContent = cobranca.descricao || 'Sem descrição';

            const status = document.createElement('p');
            status.textContent = `Status: ${cobranca.status}`;

            cartao.append(valor, descricao, status);

            if (cobranca.status === 'pendente') {

                // Verificar se o QR Code foi recuperado do banco
                const cobrancaSalva =
                    cobrancasPixCache.get(String(cobranca.id));

                if (cobrancaSalva) {
                    const botaoVerQR = document.createElement('button');

                    botaoVerQR.type = 'button';
                    botaoVerQR.textContent = 'Ver QR Code';
                    botaoVerQR.className = 'btn-secondary';

                    botaoVerQR.addEventListener('click', () => {
                        exibirQRCode(cobrancaSalva);
                    });

                    cartao.appendChild(botaoVerQR);
                }

                const botaoRecebido = document.createElement('button');

                botaoRecebido.type = 'button';
                botaoRecebido.textContent = 'Marcar como recebido';

                botaoRecebido.addEventListener('click', () => {
                    atualizarStatusCobranca(
                        cobranca.id,
                        'recebido',
                        botaoRecebido
                    );
                });

                const botaoCancelar = document.createElement('button');

                botaoCancelar.type = 'button';
                botaoCancelar.textContent = 'Cancelar cobrança';

                botaoCancelar.addEventListener('click', () => {
                    atualizarStatusCobranca(
                        cobranca.id,
                        'cancelado',
                        botaoCancelar
                    );
                });

                cartao.append(botaoRecebido, botaoCancelar);
            }

            areaCobrancas.appendChild(cartao);
        });

    } catch (erro) {
        console.error('Erro ao carregar cobranças:', erro);
    }
}

// ==========================================
// CRIAR NOVA COBRANÇA
// ==========================================

async function criarCobranca() {
    const campoValor = document.querySelector('#valorCobranca');
    const campoDescricao = document.querySelector('#descricaoCobranca');
    const mensagem = document.querySelector('#mensagemCobranca');
    const botao = document.querySelector('#btnCriarCobranca');

    // Impedir criação de cobrança sem caixa aberto
    if (!caixaAtual) {
        mensagem.textContent =
            'Você precisa abrir um caixa antes de criar uma cobrança.';
        return;
    }

    const valor = Number(campoValor.value);
    const descricao = campoDescricao.value.trim();

    if (!Number.isFinite(valor) || valor <= 0) {
        mensagem.textContent = 'Informe um valor válido.';
        return;
    }

    if (!descricao) {
        mensagem.textContent = 'Informe a descrição da cobrança.';
        return;
    }

    botao.disabled = true;
    mensagem.textContent = 'Criando cobrança...';

    // Apenas esconder o modal anterior, sem apagar os dados
    fecharModalPix();

    try {
        const resposta = await fetch('/api/cobrancas', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                valor,
                descricao
            })
        });

        if (verificarAutenticacao(resposta)) return;

        const dados = await resposta.json();

        if (!resposta.ok) {
            mensagem.textContent =
                dados.mensagem || 'Não foi possível criar a cobrança.';
            return;
        }

        campoValor.value = '';
        campoDescricao.value = '';

        mensagem.textContent = 'Cobrança criada com sucesso!';

        const qrCodeExibido = exibirQRCode(dados.cobranca);

        if (!qrCodeExibido) {
            mensagem.textContent =
                'Cobrança criada, mas os dados do QR Code não foram retornados.';
        }

        await carregarCobrancas();

    } catch (erro) {
        console.error('Erro ao criar cobrança:', erro);
        mensagem.textContent = 'Erro de conexão com o servidor.';

    } finally {
        botao.disabled = false;
    }
}

document.querySelector('#btnCriarCobranca')
    .addEventListener('click', criarCobranca);

// ==========================================
// CARREGAR DADOS AO ABRIR O DASHBOARD
// ==========================================

async function inicializarDashboard() {
    if (!token) return;

    // Consultar o caixa antes de carregar as cobranças
    await carregarCaixaAberto();

    await carregarCobrancas();
    await carregarConfiguracaoPix();
    await carregarHistoricoCaixas();
}

inicializarDashboard();