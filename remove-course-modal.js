// Remove Course Modal Functionality
// Arquivo separado para gerenciar a remoção de cursos com enrollmentss

class RemoveCourseModal {
    constructor() {
        this.currentStudentForRemoval = null;
        this.selectedCoursesForRemoval = [];
        this.studentEnrollments = [];
        this.modal = null;
        this.init();
    }

    init() {
        // Aguardar o DOM estar carregado
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.setupEventListeners());
        } else {
            this.setupEventListeners();
        }
    }

    setupEventListeners() {
        // Aguardar os elementos estarem disponíveis
        setTimeout(() => {
            this.modal = document.getElementById('remove-course-modal');
            
            // Event listeners para os botões do modal
            const cancelButton1 = document.getElementById("remove-course-cancel");
            const cancelButton2 = document.getElementById("remove-course-cancel-2");
            const confirmButton = document.getElementById("remove-course-confirm");

            if (cancelButton1) cancelButton1.addEventListener("click", () => this.closeModal());
            if (cancelButton2) cancelButton2.addEventListener("click", () => this.closeModal());
            if (confirmButton) confirmButton.addEventListener("click", () => this.removeSelectedCourses());

            console.log("RemoveCourseModal: Event listeners configurados");
        }, 1000);
    }

    async openModal(studentEmail, studentName) {
        console.log("RemoveCourseModal: Abrindo modal para", studentEmail, studentName);
        
        try {
            // Verificar se as dependências estão disponíveis
            if (typeof window.db === 'undefined') {
                console.error("Firestore não está disponível");
                return;
            }

            // Get current student data
            const studentDoc = await getDoc(doc(window.db, "students", studentEmail));
            if (!studentDoc.exists()) {
                this.showMessage("Aluno não encontrado.", "error");
                return;
            }

            const studentData = studentDoc.data();
            let assignedCourses = [];
            
            // Handle both old and new data structures
            if (studentData.assignedCourses && Array.isArray(studentData.assignedCourses)) {
                assignedCourses = studentData.assignedCourses;
            } else if (studentData.assignedCourse && studentData.assignedCourse !== "") {
                assignedCourses = [studentData.assignedCourse];
            }

            if (assignedCourses.length === 0) {
                this.showMessage("Este aluno não possui cursos atribuídos.", "error");
                return;
            }

            this.currentStudentForRemoval = studentEmail;
            this.selectedCoursesForRemoval = [];
            this.studentEnrollments = [];
            
            // Preencher nome do aluno
            const studentNameElement = document.getElementById('remove-modal-student-name');
            if (studentNameElement) {
                studentNameElement.textContent = studentName;
            }
            
            // Reset modal to first step
            this.showCourseSelectionStep();
            
            // Populate courses list
            this.updateRemoveCoursesModal(assignedCourses);
            
            // Mostrar modal
            if (this.modal) {
                this.modal.style.display = "flex";
            }
            
            console.log("RemoveCourseModal: Modal exibido com sucesso");
        } catch (error) {
            console.error("Erro ao abrir modal de remoção:", error);
            this.showMessage("Erro ao carregar dados do aluno.", "error");
        }
    }

    showCourseSelectionStep() {
        const courseStep = document.getElementById("course-selection-step");
        const enrollmentStep = document.getElementById("enrollments-selection-step");
        
        if (courseStep) courseStep.style.display = "block";
        if (enrollmentStep) enrollmentStep.style.display = "none";
    }

    showEnrollmentsSelectionStep() {
        const courseStep = document.getElementById("course-selection-step");
        const enrollmentStep = document.getElementById("enrollments-selection-step");
        
        if (courseStep) courseStep.style.display = "none";
        if (enrollmentStep) enrollmentStep.style.display = "block";
    }

    updateRemoveCoursesModal(assignedCourses) {
        const removeCoursesList = document.getElementById('remove-courses-list');
        if (!removeCoursesList) return;

        removeCoursesList.innerHTML = "";
        
        if (assignedCourses.length === 0) {
            removeCoursesList.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: var(--spacing-lg);">Nenhum curso atribuído.</p>';
            return;
        }
        
        assignedCourses.forEach(course => {
            const courseDiv = document.createElement("div");
            courseDiv.className = "course-checkbox-item";
            courseDiv.innerHTML = `
                <input type="checkbox" id="remove-course-${course}" value="${course}">
                <label for="remove-course-${course}" class="course-checkbox-label">${course}</label>
            `;
            removeCoursesList.appendChild(courseDiv);
            
            // Add click handler for the entire item
            courseDiv.addEventListener('click', (e) => {
                if (e.target.type !== 'checkbox') {
                    const checkbox = courseDiv.querySelector('input[type="checkbox"]');
                    checkbox.checked = !checkbox.checked;
                }
                
                if (courseDiv.querySelector('input[type="checkbox"]').checked) {
                    courseDiv.classList.add('checked');
                } else {
                    courseDiv.classList.remove('checked');
                }
            });
        });
    }

    async nextToEnrollments() {
        const removeCoursesList = document.getElementById('remove-courses-list');
        if (!removeCoursesList) return;

        const checkboxes = removeCoursesList.querySelectorAll('input[type="checkbox"]:checked');
        this.selectedCoursesForRemoval = Array.from(checkboxes).map(cb => cb.value);

        if (this.selectedCoursesForRemoval.length === 0) {
            this.showMessage("Selecione pelo menos um curso para continuar.", "error");
            return;
        }

        try {
            // Load enrollments for the selected courses
            await this.loadStudentEnrollments();
            this.showEnrollmentsSelectionStep();
        } catch (error) {
            console.error("Erro ao carregar enrollments:", error);
            this.showMessage("Erro ao carregar enrollments. Tente novamente.", "error");
        }
    }

    async loadStudentEnrollments() {
        const enrollmentsList = document.getElementById("enrollments-list");
        if (!enrollmentsList) return;

        enrollmentsList.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: var(--spacing-lg);">Carregando enrollments...</p>';

        try {
            console.log("RemoveCourseModal: Carregando enrollments para:", this.currentStudentForRemoval);
            console.log("RemoveCourseModal: Cursos selecionados:", this.selectedCoursesForRemoval);
            
            const enrollmentsCollectionRef = collection(window.db, "students", this.currentStudentForRemoval, "enrollments");
            console.log("RemoveCourseModal: Caminho da coleção:", enrollmentsCollectionRef.path);

            const enrollmentsSnapshot = await getDocs(enrollmentsCollectionRef);
            this.studentEnrollments = [];
            
            console.log("RemoveCourseModal: Total de enrollments encontrados:", enrollmentsSnapshot.size);
            
            if (enrollmentsSnapshot.empty) {
                console.log("RemoveCourseModal: Nenhum documento encontrado na subcoleção enrollments.");
            }

            enrollmentsSnapshot.forEach((doc) => {
                const enrollmentData = doc.data();
                console.log("RemoveCourseModal: Enrollment encontrado:", doc.id, enrollmentData);
                console.log("RemoveCourseModal: CourseName original:", enrollmentData.courseName);
                
                // Limpar aspas duplas do courseName se existirem
                const cleanCourseName = enrollmentData.courseName ? enrollmentData.courseName.replace(/"/g, '') : '';
                console.log("RemoveCourseModal: CourseName limpo:", cleanCourseName);
                
                // Verificar se o curso limpo está na lista de cursos selecionados
                const isSelected = this.selectedCoursesForRemoval.some(selectedCourse => {
                    const cleanSelectedCourse = selectedCourse.replace(/"/g, '');
                    console.log("RemoveCourseModal: Comparando:", cleanCourseName, "com", cleanSelectedCourse);
                    return cleanCourseName === cleanSelectedCourse;
                });
                
                if (isSelected) {
                    this.studentEnrollments.push({
                        id: doc.id,
                        ...enrollmentData,
                        courseName: cleanCourseName // Usar o nome limpo
                    });
                    console.log("RemoveCourseModal: Enrollment adicionado à lista:", doc.id);
                } else {
                    console.log("RemoveCourseModal: Enrollment não corresponde aos cursos selecionados:", cleanCourseName);
                }
            });

            console.log("RemoveCourseModal: Total de enrollments filtrados:", this.studentEnrollments.length);
            this.updateEnrollmentsList();
        } catch (error) {
            console.error("RemoveCourseModal: Erro ao carregar enrollments:", error);
            enrollmentsList.innerHTML = '<p style="text-align: center; color: var(--error-red); padding: var(--spacing-lg);">Erro ao carregar enrollments.</p>';
        }
    }

    updateEnrollmentsList() {
        const enrollmentsList = document.getElementById("enrollments-list");
        if (!enrollmentsList) return;

        enrollmentsList.innerHTML = "";
        
        console.log("RemoveCourseModal: Atualizando lista de enrollments. Total:", this.studentEnrollments.length);
        
        if (this.studentEnrollments.length === 0) {
            enrollmentsList.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: var(--spacing-lg);">Nenhum enrollment encontrado para os cursos selecionados.</p>';
            return;
        }
        
        this.studentEnrollments.forEach(enrollment => {
            console.log("RemoveCourseModal: Renderizando enrollment:", enrollment);
            const enrollmentDiv = document.createElement("div");
            enrollmentDiv.className = "course-checkbox-item";
            
            // Garantir que os valores existam
            const courseName = enrollment.courseName || 'Curso não especificado';
            const finalValue = enrollment.finalValue || enrollment.discountValue || 'N/A';
            const paymentMethod = enrollment.paymentMethod || 'N/A';
            const enrollmentDate = enrollment.enrollmentDate ? 
                (enrollment.enrollmentDate.seconds ? 
                    new Date(enrollment.enrollmentDate.seconds * 1000).toLocaleDateString() : 
                    new Date(enrollment.enrollmentDate).toLocaleDateString()) : 
                'N/A';
            
            enrollmentDiv.innerHTML = `
                <input type="checkbox" id="remove-enrollment-${enrollment.id}" value="${enrollment.id}" checked>
                <label for="remove-enrollment-${enrollment.id}" class="course-checkbox-label">
                    <strong>${courseName}</strong><br>
                    <small>Valor: R$ ${finalValue} | Método: ${paymentMethod} | Data: ${enrollmentDate}</small>
                </label>
            `;
            enrollmentsList.appendChild(enrollmentDiv);
            
            // Add click handler for the entire item
            enrollmentDiv.addEventListener('click', (e) => {
                if (e.target.type !== 'checkbox') {
                    const checkbox = enrollmentDiv.querySelector('input[type="checkbox"]');
                    checkbox.checked = !checkbox.checked;
                }
                
                if (enrollmentDiv.querySelector('input[type="checkbox"]').checked) {
                    enrollmentDiv.classList.add('checked');
                } else {
                    enrollmentDiv.classList.remove('checked');
                }
            });
        });
    }

    async removeSelectedCourses() {
        if (!this.currentStudentForRemoval) {
            return;
        }

        // Get selected enrollments from the second step
        const enrollmentsList = document.getElementById("enrollments-list");
        if (!enrollmentsList) return;

        const enrollmentCheckboxes = enrollmentsList.querySelectorAll('input[type="checkbox"]:checked');
        const enrollmentsToRemove = Array.from(enrollmentCheckboxes).map(cb => cb.value);
        const historyTextarea = document.getElementById('removal-history');
        const historyText = historyTextarea ? historyTextarea.value.trim() : '';

        if (this.selectedCoursesForRemoval.length === 0) {
            this.showMessage("Nenhum curso selecionado para remoção.", "error");
            return;
        }

        // Validar se o histórico foi preenchido
        if (!historyText) {
            this.showMessage("O histórico da remoção é obrigatório.", "error");
            if (historyTextarea) historyTextarea.focus();
            return;
        }

        // Show confirmation with details
        const confirmMessage = `Tem certeza que deseja remover:
- ${this.selectedCoursesForRemoval.length} curso(s): ${this.selectedCoursesForRemoval.join(', ')}
- ${enrollmentsToRemove.length} enrollment(s)

Esta ação não pode ser desfeita.`;

        if (!confirm(confirmMessage)) {
            return;
        }

        try {
            // Get current student data
            const studentDoc = await getDoc(doc(window.db, "students", this.currentStudentForRemoval));
            if (!studentDoc.exists()) {
                this.showMessage("Aluno não encontrado.", "error");
                return;
            }

            const studentData = studentDoc.data();
            let assignedCourses = [];
            
            // Handle both old and new data structures
            if (studentData.assignedCourses && Array.isArray(studentData.assignedCourses)) {
                assignedCourses = [...studentData.assignedCourses];
            } else if (studentData.assignedCourse && studentData.assignedCourse !== "") {
                assignedCourses = [studentData.assignedCourse];
            }
            
            // Remove selected courses from assignedCourses
            const updatedCourses = assignedCourses.filter(course => !this.selectedCoursesForRemoval.includes(course));
            
            // Update student data in Firestore
            await setDoc(doc(window.db, "students", this.currentStudentForRemoval), {
                ...studentData,
                assignedCourses: updatedCourses
            }, { merge: true });

            // Remove selected enrollments
            for (const enrollmentId of enrollmentsToRemove) {
                await deleteDoc(doc(window.db, "students", this.currentStudentForRemoval, "enrollments", enrollmentId));
                console.log(`RemoveCourseModal: Enrollment removido: ${enrollmentId}`);
            }

            // Registrar histórico de remoção na nova coleção
            const historyData = {
                studentEmail: this.currentStudentForRemoval,
                studentName: studentData.name || 'Nome não disponível',
                removedCourses: this.selectedCoursesForRemoval,
                removedEnrollments: enrollmentsToRemove,
                reason: historyText,
                timestamp: new Date(),
                adminUser: 'Administrador' // Pode ser substituído por dados do usuário logado
            };

            await addDoc(collection(window.db, "courseRemovalHistory"), historyData);
            
            this.closeModal();
            
            // Recarregar lista de alunos se a função existir
            if (typeof loadStudents === 'function') {
                loadStudents();
            }
            
            this.showMessage(`${this.selectedCoursesForRemoval.length} curso(s) e ${enrollmentsToRemove.length} enrollment(s) removido(s) com sucesso! Histórico registrado.`, "success");
            
            // Redirecionar para a aba de receitas do aluno
            setTimeout(() => {
                if (typeof studentRevenuesManager !== 'undefined') {
                    studentRevenuesManager.openStudentRevenues(this.currentStudentForRemoval, studentData.name);
                }
            }, 1000); // Aguardar 1 segundo para mostrar a mensagem de sucesso
        } catch (error) {
            console.error("RemoveCourseModal: Erro ao remover cursos e enrollments:", error);
            this.showMessage("Erro ao remover cursos e enrollments. Tente novamente.", "error");
        }
    }

    closeModal() {
        if (this.modal) {
            this.modal.style.display = "none";
        }
        
        this.currentStudentForRemoval = null;
        this.selectedCoursesForRemoval = [];
        this.studentEnrollments = [];
        
        // Limpar listas
        const removeCoursesList = document.getElementById('remove-courses-list');
        const enrollmentsList = document.getElementById("enrollments-list");
        
        if (removeCoursesList) removeCoursesList.innerHTML = "";
        if (enrollmentsList) enrollmentsList.innerHTML = "";
        
        // Limpar o campo de histórico
        const historyTextarea = document.getElementById('removal-history');
        if (historyTextarea) {
            historyTextarea.value = "";
        }
        
        // Reset to first step
        this.showCourseSelectionStep();
    }

    showMessage(message, type) {
        // Tentar usar a função showMessage existente
        if (typeof showMessage === 'function') {
            const studentsMessageDiv = document.getElementById('students-message');
            if (studentsMessageDiv) {
                showMessage(studentsMessageDiv, message, type);
            } else {
                console.log(`RemoveCourseModal: ${type.toUpperCase()}: ${message}`);
            }
        } else {
            console.log(`RemoveCourseModal: ${type.toUpperCase()}: ${message}`);
        }
    }
}

// Criar instância global da classe RemoveCourseModal
const removeCourseModalInstance = new RemoveCourseModal();

// Exportar a instância para uso em outros módulos
export { removeCourseModalInstance };

// Função global para compatibilidade com o script principal
window.openRemoveCourseModal = function(studentEmail, studentName) {
    removeCourseModalInstance.openModal(studentEmail, studentName);
};

console.log("RemoveCourseModal: Script carregado com sucesso");

