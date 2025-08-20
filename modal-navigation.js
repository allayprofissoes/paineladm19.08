import { removeCourseModalInstance } from "./remove-course-modal.js";

// Este script gerencia a navegação entre as etapas do modal de remoção de curso.

document.addEventListener("DOMContentLoaded", function() {
    const nextButton = document.getElementById("next-to-enrollments");
    const backButton = document.getElementById("back-to-courses");

    if (nextButton) {
        nextButton.addEventListener("click", () => {
            console.log("ModalNavigation: Botão 'Próximo' clicado.");
            if (removeCourseModalInstance) {
                removeCourseModalInstance.nextToEnrollments();
            } else {
                console.error("ModalNavigation: removeCourseModalInstance não está definido.");
            }
        });
    }

    if (backButton) {
        backButton.addEventListener("click", () => {
            console.log("ModalNavigation: Botão 'Voltar' clicado.");
            if (removeCourseModalInstance) {
                removeCourseModalInstance.showCourseSelectionStep();
            } else {
                console.error("ModalNavigation: removeCourseModalInstance não está definido.");
            }
        });
    }

    console.log("ModalNavigation: Event listeners para navegação do modal configurados.");
});


