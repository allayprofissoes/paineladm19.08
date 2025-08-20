// Commission Calculator Module
// Módulo para calcular e registrar comissões automáticas dos professores

class CommissionCalculator {
    constructor(firestore, doc, setDoc, getDoc, getDocs, collection, addDoc) {
        this.firestore = firestore;
        this.doc = doc;
        this.setDoc = setDoc;
        this.getDoc = getDoc;
        this.getDocs = getDocs;
        this.collection = collection;
        this.addDoc = addDoc;
    }

    /**
     * Função principal para calcular e registrar comissão do professor
     * @param {string} courseName - Nome do curso atribuído
     * @param {number} finalValue - Valor final pago pelo curso
     * @param {string} studentEmail - Email do aluno que comprou o curso
     * @param {string} enrollmentDate - Data da matrícula
     * @returns {Object} Resultado da operação
     */
    async calculateAndRegisterCommission(courseName, finalValue, studentEmail, enrollmentDate) {
        try {
            console.log(`🔄 Iniciando cálculo de comissão para curso: ${courseName}`);
            
            // 1. Buscar informações do curso
            const courseDoc = await this.getDoc(this.doc(this.firestore, "courses", courseName));
            
            if (!courseDoc.exists()) {
                console.warn(`⚠️ Curso "${courseName}" não encontrado`);
                return {
                    success: false,
                    message: `Curso "${courseName}" não encontrado`,
                    commissionCalculated: false
                };
            }

            const courseData = courseDoc.data();
            
            // 2. Verificar se o curso tem professor atribuído
            if (!courseData.hasTeacher || !courseData.teacherEmail) {
                console.log(`ℹ️ Curso "${courseName}" não possui professor atribuído`);
                return {
                    success: true,
                    message: `Curso "${courseName}" não possui professor atribuído`,
                    commissionCalculated: false
                };
            }

            const teacherEmail = courseData.teacherEmail;
            const teacherCommissionPercentage = courseData.teacherCommission;

            if (!teacherCommissionPercentage || teacherCommissionPercentage <= 0) {
                console.warn(`⚠️ Porcentagem de comissão não configurada para o curso "${courseName}"`);
                return {
                    success: false,
                    message: `Porcentagem de comissão não configurada para o curso "${courseName}"`,
                    commissionCalculated: false
                };
            }

            // 3. Verificar se o professor existe e está ativo
            const teacherDoc = await this.getDoc(this.doc(this.firestore, "teachers", teacherEmail));
            
            if (!teacherDoc.exists()) {
                console.warn(`⚠️ Professor "${teacherEmail}" não encontrado`);
                return {
                    success: false,
                    message: `Professor "${teacherEmail}" não encontrado`,
                    commissionCalculated: false
                };
            }

            const teacherData = teacherDoc.data();
            
            if (teacherData.status === "desativado") {
                console.warn(`⚠️ Professor "${teacherEmail}" está desativado`);
                return {
                    success: false,
                    message: `Professor "${teacherEmail}" está desativado`,
                    commissionCalculated: false
                };
            }

            // 4. Calcular valor da comissão
            const commissionValue = this.calculateCommissionValue(finalValue, teacherCommissionPercentage);
            
            console.log(`💰 Comissão calculada: ${teacherCommissionPercentage}% de R$ ${finalValue} = R$ ${commissionValue.toFixed(2)}`);

            // 5. Registrar comissão no Firestore
            const commissionRef = this.doc(this.firestore, "commissions", teacherEmail);
            const teacherCommissionsDoc = await this.getDoc(commissionRef);
            let teacherCommissionsData = teacherCommissionsDoc.exists() ? teacherCommissionsDoc.data() : { commissions: [], totalPending: 0 };

            const newCommission = {
                id: Math.random().toString(36).substr(2, 9), // Gerar um ID único para a comissão
                course: courseName,
                studentEmail: studentEmail,
                value: commissionValue,
                date: enrollmentDate,
                status: "pending", // pending, paid, cancelled
                createdAt: new Date().toISOString()
            };

            teacherCommissionsData.commissions.push(newCommission);
            teacherCommissionsData.totalPending += commissionValue;
            teacherCommissionsData.lastUpdate = new Date().toISOString();

            await this.setDoc(commissionRef, teacherCommissionsData, { merge: true });

            console.log(`✅ Comissão registrada com sucesso! ID: ${newCommission.id}`);

            return {
                success: true,
                message: `Comissão de R$ ${commissionValue.toFixed(2)} registrada para o professor ${teacherData.name}`,
                commissionCalculated: true,
                commissionData: {
                    id: newCommission.id,
                    teacherName: teacherData.name,
                    value: newCommission.value,
                    percentage: teacherCommissionPercentage
                }
            };

        } catch (error) {
            console.error('❌ Erro ao calcular e registrar comissão:', error);
            return {
                success: false,
                message: `Erro ao calcular comissão: ${error.message}`,
                commissionCalculated: false
            };
        }
    }

    /**
     * Calcula o valor da comissão baseado no valor final e porcentagem
     * @param {number} finalValue - Valor final do curso
     * @param {number} percentage - Porcentagem de comissão
     * @returns {number} Valor da comissão
     */
    calculateCommissionValue(finalValue, percentage) {
        if (!finalValue || !percentage || finalValue <= 0 || percentage <= 0) {
            return 0;
        }
        return (finalValue * percentage) / 100;
    }

    /**
     * Atualiza o registro de comissões do professor
     * @param {string} teacherEmail - Email do professor
     * @param {Object} commissionData - Dados da comissão
     * @param {string} commissionId - ID da comissão
     */


    /**
     * Busca todas as comissões de um professor
     * @param {string} teacherEmail - Email do professor
     * @param {string} status - Status das comissões (opcional)
     * @returns {Array} Lista de comissões
     */
    async getTeacherCommissions(teacherEmail, status = null) {
        try {
            const teacherCommissionsDoc = await this.getDoc(this.doc(this.firestore, "commissions", teacherEmail));
            
            if (!teacherCommissionsDoc.exists()) {
                return [];
            }

            const teacherData = teacherCommissionsDoc.data();
            let commissions = teacherData.commissions || [];

            if (status) {
                commissions = commissions.filter(c => c.status === status);
            }

            // Ordenar por data de criação (mais recente primeiro)
            commissions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

            return commissions;

        } catch (error) {
            console.error('❌ Erro ao buscar comissões do professor:', error);
            return [];
        }
    }





    /**
     * Gera relatório de comissões por período
     * @param {string} startDate - Data de início (ISO string)
     * @param {string} endDate - Data de fim (ISO string)
     * @returns {Object} Relatório de comissões
     */
    async generateCommissionReport(startDate, endDate) {
        try {
            const commissionsSnapshot = await this.getDocs(this.collection(this.firestore, "commissions"));
            const allCommissions = [];
            
            const start = new Date(startDate);
            const end = new Date(endDate);

            commissionsSnapshot.forEach((doc) => {
                const teacherData = doc.data();
                const teacherEmail = doc.id;
                const teacherName = teacherData.teacherName || teacherEmail; // Use teacherName if available, else email

                (teacherData.commissions || []).forEach(commission => {
                    const commissionDate = new Date(commission.date);
                    if (commissionDate >= start && commissionDate <= end) {
                        allCommissions.push({
                            ...commission,
                            teacherEmail: teacherEmail,
                            teacherName: teacherName,
                            id: commission.id || doc.id + '_' + Math.random().toString(36).substr(2, 9) // Ensure unique ID for report
                        });
                    }
                });
            });

            // Calcular estatísticas
            const totalCommissions = allCommissions.length;
            const totalValue = allCommissions.reduce((total, c) => total + (c.value || 0), 0);
            const pendingCommissions = allCommissions.filter(c => c.status === "pending");
            const paidCommissions = allCommissions.filter(c => c.status === "paid");
            const cancelledCommissions = allCommissions.filter(c => c.status === "cancelled");

            // Agrupar por professor
            const commissionsByTeacher = {};
            allCommissions.forEach(commission => {
                const teacherEmail = commission.teacherEmail;
                if (!commissionsByTeacher[teacherEmail]) {
                    commissionsByTeacher[teacherEmail] = {
                        teacherName: commission.teacherName,
                        commissions: [],
                        totalValue: 0,
                        pendingValue: 0,
                        paidValue: 0
                    };
                }
                
                commissionsByTeacher[teacherEmail].commissions.push(commission);
                commissionsByTeacher[teacherEmail].totalValue += commission.value || 0;
                
                if (commission.status === "pending") {
                    commissionsByTeacher[teacherEmail].pendingValue += commission.value || 0;
                } else if (commission.status === "paid") {
                    commissionsByTeacher[teacherEmail].paidValue += commission.value || 0;
                }
            });

            return {
                period: {
                    startDate: startDate,
                    endDate: endDate
                },
                summary: {
                    totalCommissions: totalCommissions,
                    totalValue: totalValue,
                    pendingCommissions: pendingCommissions.length,
                    pendingValue: pendingCommissions.reduce((total, c) => total + (c.value || 0), 0),
                    paidCommissions: paidCommissions.length,
                    paidValue: paidCommissions.reduce((total, c) => total + (c.value || 0), 0),
                    cancelledCommissions: cancelledCommissions.length,
                    cancelledValue: cancelledCommissions.reduce((total, c) => total + (c.value || 0), 0)
                },
                commissionsByTeacher: commissionsByTeacher,
                allCommissions: allCommissions
            };

        } catch (error) {
            console.error('❌ Erro ao gerar relatório de comissões:', error);
            return null;
        }
    }
}

// Variável global para o calculador de comissões
let commissionCalculator = null;

/**
 * Função de inicialização do módulo
 * @param {Object} firestore - Instância do Firestore
 * @param {Function} doc - Função doc do Firestore
 * @param {Function} setDoc - Função setDoc do Firestore
 * @param {Function} getDoc - Função getDoc do Firestore
 * @param {Function} getDocs - Função getDocs do Firestore
 * @param {Function} collection - Função collection do Firestore
 * @param {Function} addDoc - Função addDoc do Firestore
 */
function initializeCommissionCalculator(firestore, doc, setDoc, getDoc, getDocs, collection, addDoc) {
    commissionCalculator = new CommissionCalculator(firestore, doc, setDoc, getDoc, getDocs, collection, addDoc);
    console.log('✅ Módulo de Cálculo de Comissões inicializado com sucesso!');
}

/**
 * Função global para calcular comissão durante atribuição de curso
 * @param {string} courseName - Nome do curso
 * @param {number} finalValue - Valor final do curso
 * @param {string} studentEmail - Email do aluno
 * @param {string} enrollmentDate - Data da matrícula
 * @returns {Promise<Object>} Resultado da operação
 */
async function calculateTeacherCommission(courseName, finalValue, studentEmail, enrollmentDate) {
    if (!commissionCalculator) {
        console.error('❌ Módulo de cálculo de comissões não foi inicializado!');
        return {
            success: false,
            message: 'Módulo de cálculo de comissões não foi inicializado',
            commissionCalculated: false
        };
    }

    return await commissionCalculator.calculateAndRegisterCommission(courseName, finalValue, studentEmail, enrollmentDate);
}

/**
 * Função global para buscar comissões de um professor
 * @param {string} teacherEmail - Email do professor
 * @param {string} status - Status das comissões (opcional)
 * @returns {Promise<Array>} Lista de comissões
 */
async function getTeacherCommissions(teacherEmail, status = null) {
    if (!commissionCalculator) {
        console.error('❌ Módulo de cálculo de comissões não foi inicializado!');
        return [];
    }

    return await commissionCalculator.getTeacherCommissions(teacherEmail, status);
}

/**
 * Função global para atualizar status de comissão
 * @param {string} commissionId - ID da comissão
 * @param {string} newStatus - Novo status
 * @returns {Promise<Object>} Resultado da operação
 */

async function generateCommissionReport(startDate, endDate) {
    if (!commissionCalculator) {
        console.error('❌ Módulo de cálculo de comissões não foi inicializado!');
        return null;
    }

    return await commissionCalculator.generateCommissionReport(startDate, endDate);
}

// Exportar funções para uso global
window.initializeCommissionCalculator = initializeCommissionCalculator;
window.calculateTeacherCommission = calculateTeacherCommission;
window.getTeacherCommissions = getTeacherCommissions;
window.generateCommissionReport = generateCommissionReport;

console.log('📦 Módulo Commission Calculator carregado com sucesso!');

