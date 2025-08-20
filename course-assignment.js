// Course Assignment Module
// Módulo para atribuição de cursos aos alunos

// Função para inicializar o módulo de atribuição de cursos
function initializeCourseAssignment(firestore, doc, setDoc, getDoc, collection, showMessage, studentsMessageDiv) {
    
    // Função principal para atribuir curso
    async function assignCourse(currentStudentForAssignment, modalCourseSelect, modalMediaSource, modalPaymentMethod, modalDiscountValue, modalFinalValue, indicationYes, selectedIndicatorEmail, indicationBonusValue, closeAssignCourseModal, loadStudents) {
        const selectedCourse = modalCourseSelect.value;
        const mediaSource = modalMediaSource.value;
        const paymentMethod = modalPaymentMethod.value;
        const discountValue = parseFloat(modalDiscountValue.value) || 0;
        const finalValue = parseFloat(modalFinalValue.value) || 0;
        
        // Get indication data
        const hasIndication = indicationYes.checked;
        const indicatorEmail = selectedIndicatorEmail.value;
        const indicationBonus = parseFloat(indicationBonusValue.value) || 0;
        
        if (!selectedCourse || !currentStudentForAssignment) {
            return;
        }

        if (!mediaSource || !paymentMethod) {
            showMessage(studentsMessageDiv, "Por favor, preencha todos os campos obrigatórios (Mídia de Origem e Método de Pagamento).", "error");
            return;
        }

        // Validate indication data if indication is selected
        if (hasIndication && !indicatorEmail) {
            showMessage(studentsMessageDiv, "Por favor, selecione um aluno indicador.", "error");
            return;
        }

        try {
            // Get current student data
            const studentDoc = await getDoc(doc(firestore, "students", currentStudentForAssignment));
            if (!studentDoc.exists()) {
                showMessage(studentsMessageDiv, "Aluno não encontrado.", "error");
                return;
            }

            const studentData = studentDoc.data();
            
            // Get course data to include teacher information
            const courseDoc = await getDoc(doc(firestore, "courses", selectedCourse));
            let teacherName = "";
            
            if (courseDoc.exists()) {
                const courseData = courseDoc.data();
                
                // Get teacher information if course has a teacher
                if (courseData.teacher && courseData.teacher !== "") {
                    const teacherDoc = await getDoc(doc(firestore, "teachers", courseData.teacher));
                    if (teacherDoc.exists()) {
                        const teacherData = teacherDoc.data();
                        teacherName = teacherData.name;
                    }
                }
            }
            
            // Create course assignment object with all information
            const enrollmentDate = new Date().toISOString();
            const courseAssignmentObject = {
                courseName: selectedCourse,
                discountValue: discountValue,
                enrollmentDate: enrollmentDate,
                finalValue: finalValue,
                hasIndication: hasIndication,
                indicationBonus: hasIndication ? indicationBonus : 0,
                indicatorEmail: hasIndication ? indicatorEmail : null,
                mediaSource: mediaSource,
                paymentMethod: paymentMethod,
                teacherName: teacherName || null
            };
            
            let assignedCourses = [];
            
            // Handle both old and new data structures
            if (studentData.assignedCourses && Array.isArray(studentData.assignedCourses)) {
                assignedCourses = [...studentData.assignedCourses];
            } else if (studentData.assignedCourse && studentData.assignedCourse !== "") {
                // Convert old string format to new object format
                assignedCourses = [{
                    courseName: studentData.assignedCourse,
                    discountValue: 0,
                    enrollmentDate: new Date().toISOString(),
                    finalValue: 0,
                    hasIndication: false,
                    indicationBonus: 0,
                    indicatorEmail: null,
                    mediaSource: "Não informado",
                    paymentMethod: "Não informado",
                    teacherName: null
                }];
            }
            
            // Add new course assignment object if not already assigned
            const existingCourseIndex = assignedCourses.findIndex(course => 
                (typeof course === 'object' && course.courseName === selectedCourse) ||
                (typeof course === 'string' && course === selectedCourse)
            );
            
            if (existingCourseIndex === -1) {
                assignedCourses.push(courseAssignmentObject);
            } else {
                // Update existing course assignment with new information
                assignedCourses[existingCourseIndex] = courseAssignmentObject;
            }
            
            // Save student data with only assignedCourses (no separate enrollments)
            await setDoc(doc(firestore, "students", currentStudentForAssignment), {
                ...studentData,
                assignedCourses: assignedCourses
            }, { merge: true });

            // Save revenue data
            const revenueData = {
                courseName: selectedCourse,
                originalValue: (courseDoc.exists() ? courseDoc.data().value : 0),
                finalValue: finalValue,
                enrollmentDate: enrollmentDate,
                year: new Date().getFullYear(),
                month: new Date().getMonth() + 1,
                studentEmail: currentStudentForAssignment,
                paymentMethod: paymentMethod,
                mediaSource: mediaSource
            };
            await setDoc(doc(collection(firestore, "revenue")), revenueData);

            // If there's an indication, save the bonus to the indicator's account
            if (hasIndication && indicatorEmail && indicationBonus > 0) {
                try {
                    const indicatorDoc = await getDoc(doc(firestore, "students", indicatorEmail));
                    if (indicatorDoc.exists()) {
                        const indicatorData = indicatorDoc.data();
                        let indicationBonuses = indicatorData.indicationBonuses || [];
                        
                        const bonusData = {
                            studentEmail: currentStudentForAssignment,
                            courseName: selectedCourse,
                            bonusAmount: indicationBonus,
                            bonusDate: new Date().toISOString(),
                            status: "pending" // Can be "pending", "paid", "cancelled"
                        };
                        
                        indicationBonuses.push(bonusData);
                        
                        await setDoc(doc(firestore, "students", indicatorEmail), {
                            ...indicatorData,
                            indicationBonuses: indicationBonuses
                        }, { merge: true });
                    }
                } catch (indicatorError) {
                    console.error("Erro ao salvar bônus do indicador:", indicatorError);
                    // Don't fail the entire operation if indicator bonus fails
                }
            }

            // Calculate and register teacher commission
            try {
                if (typeof calculateTeacherCommission === 'function') {
                    const commissionResult = await calculateTeacherCommission(
                        selectedCourse,
                        finalValue,
                        currentStudentForAssignment,
                        enrollmentDate
                    );
                    
                    if (commissionResult.success && commissionResult.commissionCalculated) {
                        console.log(`✅ ${commissionResult.message}`);
                        // Optionally show commission info to user
                        if (commissionResult.commissionData) {
                            const commissionInfo = commissionResult.commissionData;
                            console.log(`💰 Comissão calculada: R$ ${commissionInfo.value.toFixed(2)} (${commissionInfo.percentage}%) para ${commissionInfo.teacherName}`);
                        }
                    } else if (commissionResult.success && !commissionResult.commissionCalculated) {
                        console.log(`ℹ️ ${commissionResult.message}`);
                    } else {
                        console.warn(`⚠️ ${commissionResult.message}`);
                    }
                }
            } catch (commissionError) {
                console.error("❌ Erro ao calcular comissão do professor:", commissionError);
                // Don't fail the entire operation if commission calculation fails
            }
            
            closeAssignCourseModal();
            loadStudents();
            showMessage(studentsMessageDiv, "Curso atribuído com sucesso!", "success");
        } catch (error) {
            console.error("Erro ao atribuir curso:", error);
            showMessage(studentsMessageDiv, "Erro ao atribuir curso. Tente novamente.", "error");
        }
    }

    // Função para exibir detalhes do curso em uma lista expandida
    function showCourseDetails(courseData) {
        // Create modal for course details
        const modal = document.createElement('div');
        modal.className = 'course-details-modal';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-color: rgba(0, 0, 0, 0.5);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 1000;
        `;

        const modalContent = document.createElement('div');
        modalContent.style.cssText = `
            background: white;
            padding: 20px;
            border-radius: 8px;
            max-width: 600px;
            width: 90%;
            max-height: 80%;
            overflow-y: auto;
        `;

        const title = document.createElement('h3');
        title.textContent = 'Detalhes do Curso';
        title.style.marginBottom = '15px';

        const details = document.createElement('div');
        details.style.cssText = `
            line-height: 1.6;
            font-size: 14px;
        `;

        // Parse the course data and format it nicely
        if (typeof courseData === 'object') {
            const fields = [
                { key: 'courseName', label: 'Curso' },
                { key: 'teacherName', label: 'Professor' },
                { key: 'enrollmentDate', label: 'Data de Matrícula', format: (value) => new Date(value).toLocaleDateString('pt-BR') },
                { key: 'mediaSource', label: 'Mídia de Origem' },
                { key: 'paymentMethod', label: 'Método de Pagamento' },
                { key: 'discountValue', label: 'Valor do Desconto', format: (value) => `R$ ${value.toFixed(2)}` },
                { key: 'finalValue', label: 'Valor Final', format: (value) => `R$ ${value.toFixed(2)}` },
                { key: 'hasIndication', label: 'Tem Indicação', format: (value) => value ? 'Sim' : 'Não' },
                { key: 'indicatorEmail', label: 'Email do Indicador' },
                { key: 'indicationBonus', label: 'Bônus de Indicação', format: (value) => `R$ ${value.toFixed(2)}` }
            ];

            fields.forEach(field => {
                if (courseData[field.key] !== null && courseData[field.key] !== undefined && courseData[field.key] !== '') {
                    const p = document.createElement('p');
                    const value = field.format ? field.format(courseData[field.key]) : courseData[field.key];
                    p.innerHTML = `<strong>${field.label}:</strong> ${value}`;
                    p.style.marginBottom = '8px';
                    details.appendChild(p);
                }
            });
        } else {
            // Fallback for old string format
            const p = document.createElement('p');
            p.textContent = courseData;
            details.appendChild(p);
        }

        const closeButton = document.createElement('button');
        closeButton.textContent = 'Fechar';
        closeButton.style.cssText = `
            margin-top: 15px;
            padding: 8px 16px;
            background-color: #007bff;
            color: white;
            border: none;
            border-radius: 4px;
            cursor: pointer;
        `;

        closeButton.onclick = () => {
            document.body.removeChild(modal);
        };

        modalContent.appendChild(title);
        modalContent.appendChild(details);
        modalContent.appendChild(closeButton);
        modal.appendChild(modalContent);

        // Close modal when clicking outside
        modal.onclick = (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        };

        document.body.appendChild(modal);
    }

    // Return the functions to be used externally
    return {
        assignCourse,
        showCourseDetails
    };
}

// Make the function available globally
window.initializeCourseAssignment = initializeCourseAssignment;

