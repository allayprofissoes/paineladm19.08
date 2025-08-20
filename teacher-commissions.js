// Teacher Commissions Management Module
// Este módulo gerencia as comissões de professores por curso

class TeacherCommissionsManager {
    constructor(firestore, doc, setDoc, getDoc, getDocs, collection) {
        this.firestore = firestore;
        this.doc = doc;
        this.setDoc = setDoc;
        this.getDoc = getDoc;
        this.getDocs = getDocs;
        this.collection = collection;
    }

    // Função para adicionar/atualizar comissão de um professor para um curso específico
    async addTeacherCommission(teacherEmail, courseName, commissionPercentage) {
        try {
            // Validar entrada
            if (!teacherEmail || !courseName || commissionPercentage === null || commissionPercentage === undefined) {
                throw new Error('Todos os campos são obrigatórios');
            }

            if (commissionPercentage < 0 || commissionPercentage > 100) {
                throw new Error('A porcentagem deve estar entre 0 e 100');
            }

            // Buscar dados atuais do professor
            const teacherDoc = await this.getDoc(this.doc(this.firestore, "teachers", teacherEmail));
            
            if (!teacherDoc.exists()) {
                throw new Error('Professor não encontrado');
            }

            const teacherData = teacherDoc.data();
            
            // Inicializar array de comissões se não existir
            let commissions = teacherData.courseCommissions || [];
            
            // Verificar se já existe uma comissão para este curso
            const existingCommissionIndex = commissions.findIndex(
                commission => commission.courseName === courseName
            );

            const commissionData = {
                courseName: courseName,
                percentage: commissionPercentage,
                lastUpdated: new Date().toISOString()
            };

            if (existingCommissionIndex !== -1) {
                // Atualizar comissão existente
                commissions[existingCommissionIndex] = commissionData;
            } else {
                // Adicionar nova comissão
                commissions.push(commissionData);
            }

            // Salvar no Firestore
            await this.setDoc(this.doc(this.firestore, "teachers", teacherEmail), {
                ...teacherData,
                courseCommissions: commissions
            }, { merge: true });

            return {
                success: true,
                message: `Comissão de ${commissionPercentage}% para o curso "${courseName}" ${existingCommissionIndex !== -1 ? 'atualizada' : 'adicionada'} com sucesso!`
            };

        } catch (error) {
            console.error('Erro ao adicionar comissão do professor:', error);
            return {
                success: false,
                message: error.message || 'Erro ao processar comissão do professor'
            };
        }
    }

    // Função para buscar todas as comissões de um professor
    async getTeacherCommissions(teacherEmail) {
        try {
            const teacherDoc = await this.getDoc(this.doc(this.firestore, "teachers", teacherEmail));
            
            if (!teacherDoc.exists()) {
                throw new Error('Professor não encontrado');
            }

            const teacherData = teacherDoc.data();
            return teacherData.courseCommissions || [];

        } catch (error) {
            console.error('Erro ao buscar comissões do professor:', error);
            return [];
        }
    }

    // Função para remover uma comissão específica de um professor
    async removeTeacherCommission(teacherEmail, courseName) {
        try {
            const teacherDoc = await this.getDoc(this.doc(this.firestore, "teachers", teacherEmail));
            
            if (!teacherDoc.exists()) {
                throw new Error('Professor não encontrado');
            }

            const teacherData = teacherDoc.data();
            let commissions = teacherData.courseCommissions || [];
            
            // Filtrar para remover a comissão do curso específico
            const updatedCommissions = commissions.filter(
                commission => commission.courseName !== courseName
            );

            // Salvar no Firestore
            await this.setDoc(this.doc(this.firestore, "teachers", teacherEmail), {
                ...teacherData,
                courseCommissions: updatedCommissions
            }, { merge: true });

            return {
                success: true,
                message: `Comissão para o curso "${courseName}" removida com sucesso!`
            };

        } catch (error) {
            console.error('Erro ao remover comissão do professor:', error);
            return {
                success: false,
                message: error.message || 'Erro ao remover comissão do professor'
            };
        }
    }

    // Função para buscar todos os professores com suas comissões
    async getAllTeachersWithCommissions() {
        try {
            const teachersSnapshot = await this.getDocs(this.collection(this.firestore, "teachers"));
            const teachersWithCommissions = [];

            teachersSnapshot.forEach((doc) => {
                const teacher = doc.data();
                if (teacher.status !== "desativado") {
                    teachersWithCommissions.push({
                        email: teacher.email,
                        name: teacher.name,
                        commissions: teacher.courseCommissions || []
                    });
                }
            });

            return teachersWithCommissions;

        } catch (error) {
            console.error('Erro ao buscar professores com comissões:', error);
            return [];
        }
    }

    // Função para calcular o valor da comissão baseado no valor final do curso
    calculateCommissionValue(courseValue, commissionPercentage) {
        if (!courseValue || !commissionPercentage) {
            return 0;
        }
        return (courseValue * commissionPercentage) / 100;
    }

    // Função para formatar a exibição das comissões
    formatCommissionDisplay(commissions) {
        if (!commissions || commissions.length === 0) {
            return 'Nenhuma comissão configurada';
        }

        return commissions.map(commission => 
            `${commission.courseName} - ${commission.percentage}%`
        ).join(', ');
    }
}

// Interface para gerenciar comissões na UI
class TeacherCommissionsUI {
    constructor(commissionsManager) {
        this.commissionsManager = commissionsManager;
        this.currentTeacherEmail = null;
        this.availableCourses = [];
    }

    // Função para mostrar modal de comissões
    async showCommissionsModal(teacherEmail, teacherName) {
        this.currentTeacherEmail = teacherEmail;
        
        // Criar modal se não existir
        this.createCommissionsModal();
        
        // Carregar dados do professor
        const commissions = await this.commissionsManager.getTeacherCommissions(teacherEmail);
        
        // Atualizar título do modal
        document.getElementById('commissions-modal-teacher-name').textContent = teacherName;
        
        // Renderizar comissões existentes
        this.renderCommissions(commissions);
        
        // Carregar cursos disponíveis
        await this.loadAvailableCourses();
        
        // Mostrar modal
        document.getElementById('teacher-commissions-modal').style.display = 'flex';
    }

    // Função para criar o modal de comissões
    createCommissionsModal() {
        // Verificar se o modal já existe
        if (document.getElementById('teacher-commissions-modal')) {
            return;
        }

        const modalHTML = `
            <div id="teacher-commissions-modal" class="modal" style="display: none;">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3 class="modal-title">
                            <i class="fas fa-percentage"></i>
                            Comissões do Professor: <span id="commissions-modal-teacher-name"></span>
                        </h3>
                    </div>
                    
                    <!-- Lista de comissões existentes -->
                    <div style="margin-bottom: var(--spacing-lg);">
                        <h4 style="color: var(--text-primary); margin-bottom: var(--spacing-md); display: flex; align-items: center; gap: var(--spacing-sm);">
                            <i class="fas fa-list" style="color: var(--accent-blue);"></i>
                            Comissões Configuradas
                        </h4>
                        <div id="existing-commissions-list" style="min-height: 100px; max-height: 200px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: var(--spacing-md); background: var(--tertiary-bg);">
                            <!-- Comissões serão renderizadas aqui -->
                        </div>
                    </div>

                    <!-- Formulário para adicionar nova comissão -->
                    <div style="margin-bottom: var(--spacing-lg); padding: var(--spacing-lg); background: var(--tertiary-bg); border-radius: var(--radius-md);">
                        <h4 style="color: var(--text-primary); margin-bottom: var(--spacing-md); display: flex; align-items: center; gap: var(--spacing-sm);">
                            <i class="fas fa-plus-circle" style="color: var(--accent-blue);"></i>
                            Adicionar/Atualizar Comissão
                        </h4>
                        <div class="form-grid">
                            <div class="form-group">
                                <label class="form-label" for="commission-course-select">
                                    <i class="fas fa-book" style="margin-right: var(--spacing-xs);"></i>
                                    Curso *
                                </label>
                                <select id="commission-course-select" class="form-select">
                                    <option value="">Selecione um curso...</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label class="form-label" for="commission-percentage-input">
                                    <i class="fas fa-percentage" style="margin-right: var(--spacing-xs);"></i>
                                    Porcentagem de Comissão (%) *
                                </label>
                                <input type="number" id="commission-percentage-input" class="form-input" 
                                       placeholder="Ex: 10" min="0" max="100" step="0.01">
                                <small style="color: var(--text-muted); font-size: var(--font-size-xs); margin-top: var(--spacing-xs); display: block;">
                                    Digite um valor entre 0 e 100
                                </small>
                            </div>
                        </div>
                        <div style="display: flex; justify-content: flex-end; gap: var(--spacing-md); margin-top: var(--spacing-lg);">
                            <button type="button" class="btn btn-secondary" onclick="clearCommissionForm()">
                                <i class="fas fa-times"></i>
                                Limpar
                            </button>
                            <button type="button" class="btn btn-success" onclick="saveTeacherCommission()">
                                <i class="fas fa-save"></i>
                                Salvar Comissão
                            </button>
                        </div>
                    </div>

                    <div class="modal-actions">
                        <button class="btn btn-secondary" onclick="closeCommissionsModal()">
                            <i class="fas fa-times"></i>
                            Fechar
                        </button>
                    </div>
                    
                    <div id="commissions-message" class="message" style="display: none;"></div>
                </div>
            </div>
        `;

        // Adicionar modal ao body
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    // Função para renderizar as comissões existentes
    renderCommissions(commissions) {
        const container = document.getElementById('existing-commissions-list');
        
        if (!commissions || commissions.length === 0) {
            container.innerHTML = `
                <p style="text-align: center; color: var(--text-muted); padding: var(--spacing-lg);">
                    <i class="fas fa-info-circle" style="margin-right: var(--spacing-sm);"></i>
                    Nenhuma comissão configurada ainda.
                </p>
            `;
            return;
        }

        const commissionsHTML = commissions.map(commission => `
            <div class="commission-item" style="display: flex; justify-content: space-between; align-items: center; padding: var(--spacing-sm); border-bottom: 1px solid var(--border-color); background: var(--primary-bg); border-radius: var(--radius-sm); margin-bottom: var(--spacing-sm);">
                <div>
                    <div style="font-weight: 500; color: var(--text-primary);">
                        <i class="fas fa-book" style="margin-right: var(--spacing-xs); color: var(--accent-blue);"></i>
                        ${commission.courseName}
                    </div>
                    <div style="font-size: var(--font-size-sm); color: var(--text-secondary);">
                        Comissão: ${commission.percentage}%
                        ${commission.lastUpdated ? ` | Atualizado: ${new Date(commission.lastUpdated).toLocaleDateString('pt-BR')}` : ''}
                    </div>
                </div>
                <button class="btn btn-sm btn-danger" onclick="removeTeacherCommission('${commission.courseName}')" 
                        title="Remover comissão">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `).join('');

        container.innerHTML = commissionsHTML;
    }

    // Função para carregar cursos disponíveis
    async loadAvailableCourses() {
        try {
            const coursesSnapshot = await this.commissionsManager.getDocs(
                this.commissionsManager.collection(this.commissionsManager.firestore, "courses")
            );
            
            const courseSelect = document.getElementById('commission-course-select');
            courseSelect.innerHTML = '<option value="">Selecione um curso...</option>';
            
            this.availableCourses = [];
            
            coursesSnapshot.forEach((doc) => {
                const courseName = doc.id;
                this.availableCourses.push(courseName);
                
                const option = document.createElement("option");
                option.value = courseName;
                option.textContent = courseName;
                courseSelect.appendChild(option);
            });

        } catch (error) {
            console.error('Erro ao carregar cursos:', error);
            this.showMessage('Erro ao carregar lista de cursos.', 'error');
        }
    }

    // Função para mostrar mensagens
    showMessage(message, type) {
        const messageDiv = document.getElementById('commissions-message');
        if (messageDiv) {
            messageDiv.textContent = message;
            messageDiv.className = `message ${type}`;
            messageDiv.style.display = 'flex';
            
            setTimeout(() => {
                messageDiv.style.display = 'none';
            }, 5000);
        }
    }

    // Função para fechar o modal
    closeModal() {
        const modal = document.getElementById('teacher-commissions-modal');
        if (modal) {
            modal.style.display = 'none';
        }
        this.currentTeacherEmail = null;
    }

    // Função para limpar o formulário
    clearForm() {
        document.getElementById('commission-course-select').value = '';
        document.getElementById('commission-percentage-input').value = '';
    }

    // Função para salvar comissão
    async saveCommission() {
        const courseName = document.getElementById('commission-course-select').value;
        const percentage = parseFloat(document.getElementById('commission-percentage-input').value);

        if (!courseName || isNaN(percentage)) {
            this.showMessage('Por favor, selecione um curso e digite uma porcentagem válida.', 'error');
            return;
        }

        if (percentage < 0 || percentage > 100) {
            this.showMessage('A porcentagem deve estar entre 0 e 100.', 'error');
            return;
        }

        try {
            const result = await this.commissionsManager.addTeacherCommission(
                this.currentTeacherEmail, 
                courseName, 
                percentage
            );

            if (result.success) {
                this.showMessage(result.message, 'success');
                this.clearForm();
                
                // Recarregar comissões
                const commissions = await this.commissionsManager.getTeacherCommissions(this.currentTeacherEmail);
                this.renderCommissions(commissions);
            } else {
                this.showMessage(result.message, 'error');
            }

        } catch (error) {
            console.error('Erro ao salvar comissão:', error);
            this.showMessage('Erro ao salvar comissão. Tente novamente.', 'error');
        }
    }

    // Função para remover comissão
    async removeCommission(courseName) {
        if (!confirm(`Tem certeza que deseja remover a comissão do curso "${courseName}"?`)) {
            return;
        }

        try {
            const result = await this.commissionsManager.removeTeacherCommission(
                this.currentTeacherEmail, 
                courseName
            );

            if (result.success) {
                this.showMessage(result.message, 'success');
                
                // Recarregar comissões
                const commissions = await this.commissionsManager.getTeacherCommissions(this.currentTeacherEmail);
                this.renderCommissions(commissions);
            } else {
                this.showMessage(result.message, 'error');
            }

        } catch (error) {
            console.error('Erro ao remover comissão:', error);
            this.showMessage('Erro ao remover comissão. Tente novamente.', 'error');
        }
    }
}

// Variáveis globais para o módulo
let teacherCommissionsManager = null;
let teacherCommissionsUI = null;

// Função de inicialização do módulo
function initializeTeacherCommissions(firestore, doc, setDoc, getDoc, getDocs, collection) {
    teacherCommissionsManager = new TeacherCommissionsManager(firestore, doc, setDoc, getDoc, getDocs, collection);
    teacherCommissionsUI = new TeacherCommissionsUI(teacherCommissionsManager);
    
    console.log('✅ Módulo de Comissões de Professores inicializado com sucesso!');
}

// Funções globais para serem chamadas pelo HTML
function openTeacherCommissionsModal(teacherEmail, teacherName) {
    if (teacherCommissionsUI) {
        teacherCommissionsUI.showCommissionsModal(teacherEmail, teacherName);
    } else {
        console.error('Módulo de comissões não foi inicializado!');
    }
}

function closeCommissionsModal() {
    if (teacherCommissionsUI) {
        teacherCommissionsUI.closeModal();
    }
}

function clearCommissionForm() {
    if (teacherCommissionsUI) {
        teacherCommissionsUI.clearForm();
    }
}

function saveTeacherCommission() {
    if (teacherCommissionsUI) {
        teacherCommissionsUI.saveCommission();
    }
}

function removeTeacherCommission(courseName) {
    if (teacherCommissionsUI) {
        teacherCommissionsUI.removeCommission(courseName);
    }
}

// Exportar para uso global
window.initializeTeacherCommissions = initializeTeacherCommissions;
window.openTeacherCommissionsModal = openTeacherCommissionsModal;
window.closeCommissionsModal = closeCommissionsModal;
window.clearCommissionForm = clearCommissionForm;
window.saveTeacherCommission = saveTeacherCommission;
window.removeTeacherCommission = removeTeacherCommission;

