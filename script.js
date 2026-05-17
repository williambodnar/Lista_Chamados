// Referencias principais do formulario de criacao e da tabela.
const form = document.getElementById("demanda-form");
const tabelaDemandas = document.getElementById("tabela-demandas");
const linhaTemplate = document.getElementById("linha-template");
const contadorLinhas = document.getElementById("contador-linhas");
const statusButtons = document.querySelectorAll(".status-option");
const filterButtons = document.querySelectorAll(".filter-btn");

// Referencias do modal de edicao.
const editModalBackdrop = document.getElementById("edit-modal-backdrop");
const editForm = document.getElementById("edit-form");
const editDemanda = document.getElementById("edit-demanda");
const editDescricao = document.getElementById("edit-descricao");
const editStatusInput = document.getElementById("edit-status");
const editStatusButtons = document.querySelectorAll(".edit-status-option");
const editResultado = document.getElementById("edit-resultado");
const modalCloseButton = document.getElementById("modal-close");
const modalCancelButton = document.getElementById("modal-cancel");
const saveToast = document.getElementById("save-toast");

// Referencias do modal de remocao.
const removeModalBackdrop = document.getElementById("remove-modal-backdrop");
const removeModalCloseButton = document.getElementById("remove-modal-close");
const removeCancelButton = document.getElementById("remove-cancel");
const removeConfirmButton = document.getElementById("remove-confirm");
const removeTargetText = document.getElementById("remove-target-text");

// Referencias do modal usado para confirmar a limpeza do formulario.
const clearFormButton = document.getElementById("clear-form-button");
const clearModalBackdrop = document.getElementById("clear-modal-backdrop");
const clearModalCloseButton = document.getElementById("clear-modal-close");
const clearCancelButton = document.getElementById("clear-cancel");
const clearConfirmButton = document.getElementById("clear-confirm");

// Chave unica usada para persistir os chamados no navegador.
const STORAGE_KEY = "protheusChecklistDemandas";

// Estados da tela: selecao atual, filtro aplicado e modais em uso.
let selectedStatus = "Solucionada";
let activeFilter = "Todos";
let editingIndex = null;
let editSelectedStatus = "Solucionada";
let toastTimerId = null;
let pendingRemoveIndex = null;

// Mapeia o nome do status para a classe visual correspondente na tabela.
const statusStyleMap = {
  Solucionada: "green",
  "Aguardando resposta": "blue",
  "Nao respondida": "red",
};

// Dados iniciais exibidos quando ainda nao existe informacao salva no navegador.
const initialRows = [
  {
    demanda: "Atualizacao de permissao de usuarios",
    descricao: "Solicitada revisao de acesso ao modulo financeiro para equipe administrativa.",
    status: "Solucionada",
    resultado: "Permissoes atualizadas e confirmadas pela equipe.",
    createdAt: "2026-05-16T09:15:00.000Z",
  },
  {
    demanda: "Erro na emissao de nota fiscal",
    descricao: "Sistema apresentou falha ao gerar NF-e em horario de pico.",
    status: "Aguardando resposta",
    resultado: "Suporte recebeu logs e esta analisando causa raiz.",
    createdAt: "2026-05-16T14:30:00.000Z",
  },
  {
    demanda: "Lentidao ao abrir cadastro de clientes",
    descricao: "Tela leva mais de 40 segundos para carregar em algumas maquinas.",
    status: "Nao respondida",
    resultado: "Ainda sem retorno do time de suporte.",
    createdAt: "2026-05-17T08:05:00.000Z",
  },
];

let demandas = loadDemandas();

// Atualiza a selecao visual do status durante a criacao de uma demanda.
statusButtons.forEach((button) => {
  button.addEventListener("click", () => {
    statusButtons.forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    selectedStatus = button.dataset.status;
  });
});

// Quando o formulario for limpo, o status visual volta para o padrao "Solucionada".
form.addEventListener("reset", () => {
  // Aguarda o reset dos campos para voltar ao status padrao visualmente.
  requestAnimationFrame(() => {
    statusButtons.forEach((item) => item.classList.remove("selected"));
    selectedStatus = "Solucionada";
    const defaultButton = document.querySelector('[data-status="Solucionada"]');

    if (defaultButton) {
      defaultButton.classList.add("selected");
    }
  });
});

// Cria uma nova demanda, registra data/hora e atualiza a tabela.
form.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const demanda = (formData.get("demanda") || "").toString().trim();
  const descricao = (formData.get("descricao") || "").toString().trim();
  const resultado = (formData.get("resultado") || "").toString().trim() || "-";

  if (!demanda || !descricao) {
    return;
  }

  demandas.unshift({
    demanda,
    descricao,
    status: selectedStatus,
    resultado,
    createdAt: new Date().toISOString(),
  });

  saveDemandas();
  renderTable();
  form.reset();
});

// Aplica o filtro escolhido pelo usuario na listagem.
filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    filterButtons.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    activeFilter = button.dataset.filter;
    renderTable();
  });
});

// O botao de limpar nao executa reset direto: ele abre um modal de confirmacao.
clearFormButton.addEventListener("click", () => {
  openClearModal();
});

// Mantem o status selecionado dentro do modal de edicao sincronizado com a interface.
editStatusButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setEditSelectedStatus(button.dataset.editStatus);
  });
});

// Monta uma linha da tabela a partir de um objeto de demanda.
function renderRow(item, index) {
  const row = linhaTemplate.content.firstElementChild.cloneNode(true);

  row.querySelector(".col-demanda").textContent = item.demanda;
  row.querySelector(".col-descricao").textContent = item.descricao;
  row.querySelector(".col-criada-em").textContent = formatDateTime(item.createdAt);

  const badge = document.createElement("span");
  badge.className = `status-badge ${statusStyleMap[item.status] || "blue"}`;
  badge.textContent = item.status;
  row.querySelector(".col-status").appendChild(badge);

  row.querySelector(".col-resultado").textContent = item.resultado || "-";

  const editButton = row.querySelector(".btn-edit");
  editButton.addEventListener("click", () => {
    openEditModal(index);
  });

  const removeButton = row.querySelector(".btn-remove");
  removeButton.addEventListener("click", () => {
    openRemoveModal(index);
  });

  tabelaDemandas.appendChild(row);
}

// Renderiza a tabela completa considerando o filtro atual.
function renderTable() {
  tabelaDemandas.innerHTML = "";

  const filteredDemandas = demandas
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => activeFilter === "Todos" || item.status === activeFilter);

  filteredDemandas.forEach(({ item, index }) => renderRow(item, index));
  updateCounter(filteredDemandas.length, demandas.length);
}

// Exibe o total de itens ou o total filtrado, dependendo do modo atual.
function updateCounter(filteredTotal, total) {
  if (activeFilter === "Todos") {
    contadorLinhas.textContent = `${total} ${total === 1 ? "item registrado" : "itens registrados"}`;
    return;
  }

  contadorLinhas.textContent = `${filteredTotal} exibidos de ${total}`;
}

// Carrega os dados salvos no navegador e garante que cada item tenha data de criacao.
function loadDemandas() {
  const stored = localStorage.getItem(STORAGE_KEY);

  if (!stored) {
    return [...initialRows];
  }

  try {
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      return [...initialRows];
    }

    return parsed.map((item) => ({
      ...item,
      createdAt: item.createdAt || new Date().toISOString(),
    }));
  } catch {
    return [...initialRows];
  }
}

// Persiste o estado atual da lista no localStorage.
function saveDemandas() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(demandas));
}

// Mostra rapidamente o toast de sucesso apos salvar uma edicao.
function showSaveToast() {
  if (!saveToast) {
    return;
  }

  saveToast.classList.add("visible");

  if (toastTimerId) {
    clearTimeout(toastTimerId);
  }

  toastTimerId = setTimeout(() => {
    saveToast.classList.remove("visible");
    toastTimerId = null;
  }, 1900);
}

// Formata a data ISO em um texto mais legivel no padrao brasileiro.
function formatDateTime(isoDate) {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "Data invalida";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

// Sincroniza o status selecionado dentro do modal de edicao.
function setEditSelectedStatus(status) {
  editSelectedStatus = status || "Solucionada";
  editStatusInput.value = editSelectedStatus;

  editStatusButtons.forEach((button) => {
    const isSelected = button.dataset.editStatus === editSelectedStatus;
    button.classList.toggle("selected", isSelected);
  });
}

// Abre o modal de edicao preenchendo todos os campos da demanda atual.
function openEditModal(index) {
  const item = demandas[index];

  if (!item) {
    return;
  }

  editingIndex = index;
  editDemanda.value = item.demanda || "";
  editDescricao.value = item.descricao || "";
  setEditSelectedStatus(item.status || "Solucionada");
  editResultado.value = item.resultado === "-" ? "" : item.resultado || "";
  editModalBackdrop.classList.remove("hidden");
}

// Fecha o modal de edicao e limpa o estado temporario associado a ele.
function closeEditModal() {
  editModalBackdrop.classList.add("hidden");
  editForm.reset();
  editingIndex = null;
}

// Abre o modal de confirmacao de remocao com o titulo da demanda escolhida.
function openRemoveModal(index) {
  const item = demandas[index];

  if (!item) {
    return;
  }

  pendingRemoveIndex = index;
  removeTargetText.textContent = item.demanda || "Chamado sem titulo";
  removeModalBackdrop.classList.remove("hidden");
}

// Fecha o modal de remocao e limpa o item pendente de exclusao.
function closeRemoveModal() {
  removeModalBackdrop.classList.add("hidden");
  removeTargetText.textContent = "";
  pendingRemoveIndex = null;
}

// Exibe a confirmacao antes de limpar o formulario de nova demanda.
function openClearModal() {
  clearModalBackdrop.classList.remove("hidden");
}

// Fecha o modal de limpeza sem alterar os campos do formulario.
function closeClearModal() {
  clearModalBackdrop.classList.add("hidden");
}

// Salva as alteracoes de uma demanda sem perder a data original de criacao.
editForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (editingIndex === null) {
    return;
  }

  const demanda = editDemanda.value.trim();
  const descricao = editDescricao.value.trim();
  const status = editSelectedStatus;
  const resultado = editResultado.value.trim() || "-";

  if (!demanda || !descricao) {
    return;
  }

  demandas[editingIndex] = {
    demanda,
    descricao,
    status,
    resultado,
    createdAt: demandas[editingIndex].createdAt || new Date().toISOString(),
  };

  saveDemandas();
  renderTable();
  closeEditModal();
  showSaveToast();
});

// Botoes simples de fechar/cancelar para cada modal.
modalCloseButton.addEventListener("click", closeEditModal);
modalCancelButton.addEventListener("click", closeEditModal);
removeModalCloseButton.addEventListener("click", closeRemoveModal);
removeCancelButton.addEventListener("click", closeRemoveModal);
clearModalCloseButton.addEventListener("click", closeClearModal);
clearCancelButton.addEventListener("click", closeClearModal);

// Remove definitivamente a demanda somente apos confirmacao do usuario.
removeConfirmButton.addEventListener("click", () => {
  if (pendingRemoveIndex === null) {
    return;
  }

  demandas.splice(pendingRemoveIndex, 1);
  saveDemandas();
  renderTable();
  closeRemoveModal();
});

// Limpa o formulario apenas depois da confirmacao explicita do usuario.
clearConfirmButton.addEventListener("click", () => {
  form.reset();
  closeClearModal();
});

// Clique no fundo escurecido tambem fecha o modal de edicao.
editModalBackdrop.addEventListener("click", (event) => {
  if (event.target === editModalBackdrop) {
    closeEditModal();
  }
});

// Clique no fundo escurecido tambem fecha o modal de remocao.
removeModalBackdrop.addEventListener("click", (event) => {
  if (event.target === removeModalBackdrop) {
    closeRemoveModal();
  }
});

// Clique no fundo escurecido tambem fecha o modal de limpeza.
clearModalBackdrop.addEventListener("click", (event) => {
  if (event.target === clearModalBackdrop) {
    closeClearModal();
  }
});

// A tecla Escape fecha o modal atualmente aberto, priorizando o mais recente. 
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !clearModalBackdrop.classList.contains("hidden")) {
    closeClearModal();
    return;
  }

  if (event.key === "Escape" && !removeModalBackdrop.classList.contains("hidden")) {
    closeRemoveModal();
    return;
  }

  if (event.key === "Escape" && !editModalBackdrop.classList.contains("hidden")) {
    closeEditModal();
  }
});

// Persistencia e renderizacao inicial da aplicacao quando a pagina carrega.
saveDemandas();
renderTable();
