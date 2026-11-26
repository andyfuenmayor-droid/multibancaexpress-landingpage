/**
 * LEADS.JS - Captura y Gestión de Solicitudes en Tiempo Real
 * Conexión segura con Supabase y WhatsApp estructurado
 */

const WHATSAPP_PHONE_DEFAULT = '584126848984'; // Número oficial de soporte comercial

// Abrir Modal de Registro con datos precargados
window.openRegistrationModal = (preselectedPlan = 'Profesional', preselectedPoints = 5) => {
  const modal = document.getElementById('lead-modal-overlay');
  const planInput = document.getElementById('lead-plan');
  const pointsInput = document.getElementById('lead-points');
  const modalTitle = document.getElementById('modal-title');
  const modalSubtitle = document.getElementById('modal-subtitle');
  const submitBtn = document.getElementById('modal-submit-btn');

  if (planInput && preselectedPlan) {
    for (let opt of planInput.options) {
      if (opt.text.toLowerCase().includes(preselectedPlan.toLowerCase()) || opt.value.toLowerCase().includes(preselectedPlan.toLowerCase())) {
        planInput.value = opt.value;
        break;
      }
    }
  }

  if (pointsInput && preselectedPoints) {
    pointsInput.value = preselectedPoints;
  }

  if (modalTitle && modalSubtitle && submitBtn) {
    modalTitle.innerHTML = `Registrarse - <span style="color: var(--primary);">${preselectedPlan}</span>`;
    modalSubtitle.innerText = 'Completa tus datos para registrar tu negocio y activar tu acceso de inmediato.';
    submitBtn.innerHTML = 'Completar Registro y Activar en WhatsApp';
  }

  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
};

window.openDemoModal = (plan = 'Demostración General') => {
  window.openRegistrationModal(plan, 5);
};

window.goToRegisterForm = (plan = 'Plan Profesional') => {
  const planSelect = document.getElementById('inpage-lead-plan');
  if (planSelect) {
    for (let opt of planSelect.options) {
      if (opt.text.toLowerCase().includes(plan.toLowerCase()) || opt.value.toLowerCase().includes(plan.toLowerCase())) {
        planSelect.value = opt.value;
        break;
      }
    }
  }
  const regSection = document.getElementById('registro');
  if (regSection) {
    regSection.scrollIntoView({ behavior: 'smooth' });
  }
};

// Cerrar Modal
window.closeDemoModal = () => {
  const modal = document.getElementById('lead-modal-overlay');
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
};

// Toast Notification
window.showToast = (message, type = 'success') => {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'toast';
  const dotColor = type === 'warn' ? '#d97706' : '#10b981';
  toast.innerHTML = `<span style="width:8px;height:8px;border-radius:9999px;background:${dotColor};flex-shrink:0;"></span> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4500);
};

// Direct WhatsApp Contact
window.contactWhatsAppDirect = (customMsg = null) => {
  const defaultText = encodeURIComponent("¡Hola! Me interesa conocer más sobre la plataforma Multibanca Express para Operadoras y Taquillas. ¿Podrían brindarme información y una demostración?");
  const msg = customMsg ? encodeURIComponent(customMsg) : defaultText;
  const url = `https://wa.me/${WHATSAPP_PHONE_DEFAULT}?text=${msg}`;
  window.open(url, '_blank');
};

document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('lead-modal-overlay');
  const closeBtn = document.getElementById('modal-close-btn');
  const modalForm = document.getElementById('lead-capture-form');
  const inpageForm = document.getElementById('inpage-register-form');

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) window.closeDemoModal();
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', window.closeDemoModal);
  }

  // Función genérica para procesar registro
  const processRegistration = async ({ name, business, phone, email, pointsRaw, plan, state, address, submitBtn, isModal = false }) => {
    if (!name || !phone || !business) {
      window.showToast('Por favor completa todos los campos requeridos (*)', 'warn');
      return;
    }

    let numericPoints = 5;
    const parsedPoints = parseInt(pointsRaw);
    if (!isNaN(parsedPoints)) {
      numericPoints = parsedPoints;
    }

    const originalBtnText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Guardando expediente...';

    // 1. Guardar en LocalStorage
    try {
      const savedLeads = JSON.parse(localStorage.getItem('saas_leads') || '[]');
      savedLeads.push({ name, business, phone, email, points: numericPoints, plan, state, address, createdAt: new Date().toISOString() });
      localStorage.setItem('saas_leads', JSON.stringify(savedLeads));
    } catch (e) {}

    // 2. Enviar a Supabase vía Proxy Endpoint Nginx /api/leads
    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          banca: business,
          representante: name,
          telefono: phone,
          email: email || null,
          puntos_venta: numericPoints,
          estado: state || 'N/A',
          direccion: address || `Plan: ${plan}`
        })
      });
      if (response.ok) {
        window.showToast('Registro guardado con éxito en el sistema', 'success');
      }
    } catch (dbErr) {
      console.error('Error enviando lead a Supabase:', dbErr);
    }

    // 3. Mensaje Estructurado para WhatsApp
    const waMessage = 
`👋 *SOLICITUD DE REGISTRO / PLAN - MULTIBANCA EXPRESS*

👤 *Representante:* ${name}
🏢 *Banca / Operadora:* ${business}
📱 *WhatsApp:* ${phone}
📧 *Email:* ${email || 'No especificado'}
📍 *Puntos de Venta:* ${numericPoints} agencias
💎 *Plan de Interés:* ${plan}
🗺️ *Ubicación:* ${state || 'No especificado'}
📫 *Dirección:* ${address || 'No especificado'}

_Generado automáticamente desde multibancaexpress.com_`;

    submitBtn.innerHTML = 'Expediente Creado';
    window.showToast('Redirigiendo a WhatsApp para activación...', 'success');

    setTimeout(() => {
      if (isModal) window.closeDemoModal();
      window.contactWhatsAppDirect(waMessage);
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;
    }, 1200);
  };

  // Formulario en Modal
  if (modalForm) {
    modalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('lead-name')?.value.trim();
      const business = document.getElementById('lead-business')?.value.trim();
      const phone = document.getElementById('lead-phone')?.value.trim();
      const email = document.getElementById('lead-email')?.value.trim();
      const pointsRaw = document.getElementById('lead-points')?.value;
      const plan = document.getElementById('lead-plan')?.value;
      const state = document.getElementById('lead-state')?.value.trim();
      const address = document.getElementById('lead-address')?.value.trim();
      const submitBtn = document.getElementById('modal-submit-btn');

      processRegistration({ name, business, phone, email, pointsRaw, plan, state, address, submitBtn, isModal: true });
    });
  }

  // Formulario en Página
  if (inpageForm) {
    inpageForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('inpage-lead-name')?.value.trim();
      const business = document.getElementById('inpage-lead-business')?.value.trim();
      const phone = document.getElementById('inpage-lead-phone')?.value.trim();
      const email = document.getElementById('inpage-lead-email')?.value.trim();
      const pointsRaw = document.getElementById('inpage-lead-points')?.value;
      const plan = document.getElementById('inpage-lead-plan')?.value;
      const state = document.getElementById('inpage-lead-state')?.value.trim();
      const address = document.getElementById('inpage-lead-address')?.value.trim();
      const submitBtn = document.getElementById('inpage-submit-btn');

      processRegistration({ name, business, phone, email, pointsRaw, plan, state, address, submitBtn, isModal: false });
    });
  }
});
