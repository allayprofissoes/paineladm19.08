// Student Revenues Module - Gerenciamento de receitas específicas do aluno
// Este arquivo é responsável por carregar e exibir as receitas de um aluno específico

class StudentRevenuesManager {
    constructor() {
        this.currentStudentEmail = null;
        this.currentStudentName = null;
        this.studentRevenues = [];
        this.firestore = null;
        this.getDocs = null;
        this.collection = null;
        this.doc = null;
        this.getDoc = null;
        this.setDoc = null;
    }

    // Inicializar dependências do Firebase
    initialize(firestoreInstance, getDocsFunction, collectionFunction, docFunction, getDocFunction, setDocFunction) {
        this.firestore = firestoreInstance;
        this.getDocs = getDocsFunction;
        this.collection = collectionFunction;
        this.doc = docFunction;
        this.getDoc = getDocFunction;
        this.setDoc = setDocFunction;
        
        console.log("StudentRevenuesManager: Módulo inicializado com sucesso!");
    }

    // Abrir a aba de receitas para um aluno específico
    async openStudentRevenues(studentEmail, studentName) {
        console.log("StudentRevenuesManager: Abrindo receitas para", studentEmail, studentName);
        
        this.currentStudentEmail = studentEmail;
        this.currentStudentName = studentName;
        
        // Navegar para a seção de receitas do aluno
        this.showStudentRevenuesSection();
        
        // Atualizar título da seção
        this.updateSectionTitle();
        
        // Carregar receitas do aluno
        await this.loadStudentRevenues();
    }

    // Mostrar a seção de receitas do aluno
    showStudentRevenuesSection() {
        // Remover classe active de todas as seções
        const sections = document.querySelectorAll(".section");
        sections.forEach(section => section.classList.remove("active"));
        
        // Mostrar seção de receitas do aluno
        const studentRevenuesSection = document.getElementById("student-revenues");
        if (studentRevenuesSection) {
            studentRevenuesSection.classList.add("active");
        }
        
        // Atualizar navegação
        const navLinks = document.querySelectorAll(".nav-link");
        navLinks.forEach(link => link.classList.remove("active"));
        
        // Atualizar título da página
        const pageTitle = document.getElementById("page-title");
        const breadcrumbCurrent = document.getElementById("breadcrumb-current");
        
        if (pageTitle) pageTitle.textContent = "Receitas do Aluno";
        if (breadcrumbCurrent) breadcrumbCurrent.textContent = "Receitas do Aluno";
    }

    // Atualizar título da seção com nome do aluno
    updateSectionTitle() {
        const studentNameElement = document.getElementById("student-revenues-name");
        if (studentNameElement) {
            studentNameElement.textContent = this.currentStudentName || this.currentStudentEmail;
        }
        
        const studentEmailElement = document.getElementById("student-revenues-email");
        if (studentEmailElement) {
            studentEmailElement.textContent = this.currentStudentEmail;
        }
    }

    // Carregar receitas do aluno
    async loadStudentRevenues() {
        try {
            console.log("StudentRevenuesManager: Carregando receitas para", this.currentStudentEmail);
            
            // Mostrar mensagem de carregamento
            this.showMessage("Carregando receitas do aluno...", "info");
            
            // Buscar receitas na coleção "revenue" filtradas por studentEmail
            const revenuesSnapshot = await this.getDocs(this.collection(this.firestore, "revenue"));
            
            this.studentRevenues = [];
            
            revenuesSnapshot.forEach((doc) => {
                const revenueData = doc.data();
                
                // Filtrar apenas receitas do aluno atual
                if (revenueData.studentEmail === this.currentStudentEmail) {
                    this.studentRevenues.push({
                        id: doc.id,
                        ...revenueData
                    });
                }
            });
            
            console.log("StudentRevenuesManager: Receitas encontradas:", this.studentRevenues.length);
            
            // Ordenar por data (mais recente primeiro)
            this.studentRevenues.sort((a, b) => new Date(b.enrollmentDate) - new Date(a.enrollmentDate));
            
            // Exibir receitas
            this.displayStudentRevenues();
            
            this.showMessage(`${this.studentRevenues.length} receita(s) encontrada(s) para este aluno.`, "success");
            
        } catch (error) {
            console.error("StudentRevenuesManager: Erro ao carregar receitas:", error);
            this.showMessage("Erro ao carregar receitas do aluno. Tente novamente.", "error");
        }
    }

    // Exibir receitas do aluno
    displayStudentRevenues() {
        const revenuesContainer = document.getElementById("student-revenues-list");
        
        if (!revenuesContainer) {
            console.error("StudentRevenuesManager: Container de receitas não encontrado!");
            return;
        }
        
        // Limpar container
        revenuesContainer.innerHTML = "";
        
        if (this.studentRevenues.length === 0) {
            revenuesContainer.innerHTML = `
                <div style="text-align: center; padding: var(--spacing-xl); color: var(--text-muted);">
                    <i class="fas fa-receipt" style="font-size: 3em; margin-bottom: var(--spacing-md); opacity: 0.5;"></i>
                    <h3 style="margin-bottom: var(--spacing-sm);">Nenhuma Receita Encontrada</h3>
                    <p>Este aluno ainda não possui receitas registradas.</p>
                </div>
            `;
            return;
        }
        
        // Criar tabela de receitas
        const table = document.createElement("table");
        table.className = "data-table";
        table.style.width = "100%";
        
        // Cabeçalho da tabela
        const thead = document.createElement("thead");
        thead.innerHTML = `
            <tr>
                <th>Data</th>
                <th>Curso</th>
                <th>Valor Original</th>
                <th>Valor Final</th>
                <th>Método Pagamento</th>
                <th>Status Reembolso</th>
                <th>Ações</th>
            </tr>
        `;
        table.appendChild(thead);
        
        // Corpo da tabela
        const tbody = document.createElement("tbody");
        
        this.studentRevenues.forEach(revenue => {
            const row = document.createElement("tr");
            
            // Formatar data
            const enrollmentDate = new Date(revenue.enrollmentDate);
            const formattedDate = enrollmentDate.toLocaleDateString("pt-BR");
            
            // Formatar valores
            const originalValue = (revenue.originalValue || 0).toFixed(2);
            const finalValue = (revenue.finalValue || 0).toFixed(2);
            
            // Status de reembolso
            const isRefunded = revenue.reembolso === true;
            const refundStatus = isRefunded ? 
                '<span class="refund-status refunded">Reembolsado</span>' : 
                '<span class="refund-status active">Ativo</span>';
            
            // Botão de ação
            const actionButton = isRefunded ? 
                `<button class="btn btn-secondary btn-sm" onclick="studentRevenuesManager.removeRefund('${revenue.id}')" title="Remover Reembolso">
                    <i class="fas fa-undo"></i> Reverter
                </button>` :
                `<button class="btn btn-warning btn-sm" onclick="studentRevenuesManager.markAsRefunded('${revenue.id}')" title="Marcar como Reembolsado">
                    <i class="fas fa-money-bill-wave"></i> Reembolsar
                </button>`;
            
            row.innerHTML = `
                <td>${formattedDate}</td>
                <td>
                    <div style="font-weight: 500;">${revenue.courseName}</div>
                </td>
                <td>R$ ${originalValue}</td>
                <td>
                    <span style="font-weight: 500; color: var(--success-color);">R$ ${finalValue}</span>
                </td>
                <td>
                    <span class="payment-method-badge ${this.getPaymentMethodClass(revenue.paymentMethod)}">
                        ${revenue.paymentMethod || 'N/A'}
                    </span>
                </td>
                <td>${refundStatus}</td>
                <td>${actionButton}</td>
            `;
            
            tbody.appendChild(row);
        });
        
        table.appendChild(tbody);
        revenuesContainer.appendChild(table);
    }

    // Marcar receita como reembolsada
    async markAsRefunded(revenueId) {
        try {
            const revenue = this.studentRevenues.find(r => r.id === revenueId);
            if (!revenue) {
                this.showMessage("Receita não encontrada.", "error");
                return;
            }
            
            const confirmMessage = `Tem certeza que deseja marcar como REEMBOLSADO?\n\nCurso: ${revenue.courseName}\nValor: R$ ${revenue.finalValue}\n\nEsta ação irá excluir esta receita dos cálculos financeiros.`;
            
            if (!confirm(confirmMessage)) {
                return;
            }
            
            // Atualizar documento no Firestore
            await this.setDoc(this.doc(this.firestore, "revenue", revenueId), {
                ...revenue,
                reembolso: true,
                dataReembolso: new Date(),
                adminReembolso: "Administrador" // Pode ser substituído por dados do usuário logado
            }, { merge: true });
            
            this.showMessage("Receita marcada como reembolsada com sucesso!", "success");
            
            // Recarregar receitas
            await this.loadStudentRevenues();
            
        } catch (error) {
            console.error("StudentRevenuesManager: Erro ao marcar reembolso:", error);
            this.showMessage("Erro ao marcar reembolso. Tente novamente.", "error");
        }
    }

    // Remover marcação de reembolso
    async removeRefund(revenueId) {
        try {
            const revenue = this.studentRevenues.find(r => r.id === revenueId);
            if (!revenue) {
                this.showMessage("Receita não encontrada.", "error");
                return;
            }
            
            const confirmMessage = `Tem certeza que deseja REVERTER o reembolso?\n\nCurso: ${revenue.courseName}\nValor: R$ ${revenue.finalValue}\n\nEsta ação irá incluir novamente esta receita nos cálculos financeiros.`;
            
            if (!confirm(confirmMessage)) {
                return;
            }
            
            // Atualizar documento no Firestore
            await this.setDoc(this.doc(this.firestore, "revenue", revenueId), {
                ...revenue,
                reembolso: false,
                dataReversaoReembolso: new Date(),
                adminReversaoReembolso: "Administrador" // Pode ser substituído por dados do usuário logado
            }, { merge: true });
            
            this.showMessage("Reembolso revertido com sucesso!", "success");
            
            // Recarregar receitas
            await this.loadStudentRevenues();
            
        } catch (error) {
            console.error("StudentRevenuesManager: Erro ao reverter reembolso:", error);
            this.showMessage("Erro ao reverter reembolso. Tente novamente.", "error");
        }
    }

    // Voltar para a lista de alunos
    backToStudents() {
        // Navegar para a seção de alunos
        const navLink = document.querySelector('.nav-link[data-section="students"]');
        if (navLink) {
            navLink.click();
        }
    }

    // Obter classe CSS do método de pagamento
    getPaymentMethodClass(method) {
        switch (method?.toLowerCase()) {
            case 'pix':
                return 'payment-pix';
            case 'dinheiro':
                return 'payment-cash';
            case 'cartao':
                return 'payment-card';
            default:
                return 'payment-default';
        }
    }

    // Exibir mensagens
    showMessage(message, type) {
        const messageElement = document.getElementById("student-revenues-message");
        
        if (!messageElement) {
            console.log(`StudentRevenuesManager: ${message}`);
            return;
        }
        
        messageElement.textContent = message;
        messageElement.className = `message ${type}`;
        messageElement.style.display = "flex";
        
        // Auto-hide success and info messages
        if (type === 'success' || type === 'info') {
            setTimeout(() => {
                messageElement.style.display = "none";
            }, 5000);
        }
    }
}

// Criar instância global
const studentRevenuesManager = new StudentRevenuesManager();

// Tornar disponível globalmente
window.studentRevenuesManager = studentRevenuesManager;

console.log("StudentRevenuesManager: Módulo carregado com sucesso!");

