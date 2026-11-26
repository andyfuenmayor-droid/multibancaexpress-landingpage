/**
 * CALCULATOR.JS - Calculadora dinámica de ROI y Cotizador en tiempo real
 * Sincronizado en vivo con el catálogo oficial de Multibanca Express (Supabase / saas-administrador-web)
 */

document.addEventListener('DOMContentLoaded', () => {
  const agenciasRange = document.getElementById('calc-agencias');
  const agenciasDisplay = document.getElementById('calc-agencias-val');
  
  const planRadios = document.querySelectorAll('input[name="calc-plan-choice"]');
  const recPlanName = document.getElementById('rec-plan-name');
  const planBadgeDesc = document.getElementById('calc-plan-desc');
  const recommendationBox = document.getElementById('calc-recommendation-box');
  const totalPrice = document.getElementById('calc-total-price');
  const formulaBreakdown = document.getElementById('calc-formula-breakdown');
  const hireBtn = document.getElementById('calc-hire-btn');
  const billingToggle = document.getElementById('billing-toggle');
  const labelMonthly = document.getElementById('label-monthly');
  const labelAnnual = document.getElementById('label-annual');

  // Configuración de conexión con Backend PostgreSQL DigitalOcean
  const SUPABASE_REST_URL = 'https://crm.multibancaexpress.com/rest/v1/config_sistema?parametro=eq.planes_saas_catalogo&select=valor';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVudm9qcnl1eGRtY2FtbG9sa2dwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIwNzY1NzMsImV4cCI6MjA4NzY1MjU3M30.0zGpypHi09GInBksu-zNAKi1k-cTHIBM39YrsEaamRc';

  // Planes oficiales por defecto
  const PLAN_RATES = {
    'basico': {
      name: 'Básico (SaaS)',
      base: 150,
      perPoint: 0,
      pointLimit: 100,
      modules: '16 / 23 módulos',
      desc: 'Gestión operativa completa de agencias hasta Caja Maestra.',
      rawModules: []
    },
    'profesional': {
      name: 'Profesional',
      base: 250,
      perPoint: 0,
      pointLimit: 200,
      modules: '21 / 23 módulos',
      desc: 'Gestión integral de Agencias, Operadoras y Proveedores.',
      rawModules: []
    },
    'elite': {
      name: 'Elite Enterprise',
      base: 300,
      perPoint: 0,
      pointLimit: 500,
      modules: '23 / 23 módulos (Control Total)',
      desc: 'Control total sin límites: Incluye Auditoría Híbrida y Gastos Administrativos.',
      rawModules: []
    }
  };

  let selectedPlanKey = 'profesional';
  let isAnnual = false;

  const calculateROI = () => {
    const agencias = parseInt(agenciasRange ? agenciasRange.value : '10', 10);
    if (agenciasDisplay) agenciasDisplay.textContent = agencias;

    // Obtener plan seleccionado
    const planInfo = PLAN_RATES[selectedPlanKey] || PLAN_RATES['profesional'];

    if (recPlanName) recPlanName.textContent = planInfo.name;
    if (planBadgeDesc) planBadgeDesc.textContent = `${planInfo.modules} • ${planInfo.desc}`;

    // Cálculo matemático exacto:
    // El costo base cubre hasta el límite de agencias (pointLimit).
    // Solo las agencias adicionales por encima del límite se multiplican por el costo adicional por punto.
    const effectivePointCost = planInfo.perPoint !== undefined && planInfo.perPoint !== null ? Number(planInfo.perPoint) : 0;
    const effectiveBase = Number(planInfo.base) || 150;
    const limitAgencias = planInfo.pointLimit !== undefined && planInfo.pointLimit !== null ? Number(planInfo.pointLimit) : 0;

    const extraAgencias = (limitAgencias > 0) ? Math.max(0, agencias - limitAgencias) : 0;
    const extraCost = extraAgencias * effectivePointCost;

    let subtotal = effectiveBase + extraCost;
    let finalTotal = isAnnual ? subtotal * 0.85 : subtotal;

    if (totalPrice) {
      totalPrice.innerHTML = `$${Math.round(finalTotal)}<span>/mes</span>`;
    }

    if (formulaBreakdown) {
      let breakdownHtml = '';
      if (limitAgencias > 0) {
        if (extraAgencias > 0) {
          const costPart = effectivePointCost > 0
            ? `(${extraAgencias} ag. adicionales × $${effectivePointCost})`
            : `(${extraAgencias} ag. adicionales sin costo extra)`;
          breakdownHtml = `Base $${effectiveBase} (hasta ${limitAgencias} ag. incluidas) + ${costPart} = <b>$${Math.round(subtotal)} USD/mes</b>`;
        } else {
          breakdownHtml = `Base $${effectiveBase} (${agencias} de ${limitAgencias} agencias incluidas en el plan) = <b>$${Math.round(subtotal)} USD/mes</b> <span style="color: #4ade80; font-weight: 600;">(Sin costo adicional)</span>`;
        }
      } else {
        breakdownHtml = `Base $${effectiveBase} (${agencias} agencias • Sin límite de agencias) = <b>$${Math.round(subtotal)} USD/mes</b>`;
      }

      if (isAnnual) {
        breakdownHtml += ` <br><span style="color: #4ade80;">✓ 15% Descuento Anual aplicado: <b>$${Math.round(finalTotal)} USD/mes</b></span>`;
      }
      formulaBreakdown.innerHTML = breakdownHtml;
    }

    // Recomendación Inteligente de Próximo Plan
    if (recommendationBox) {
      let nextKey = null;
      if (selectedPlanKey === 'basico') nextKey = 'profesional';
      else if (selectedPlanKey === 'profesional') nextKey = 'elite';

      if (nextKey && PLAN_RATES[nextKey]) {
        const nextPlan = PLAN_RATES[nextKey];
        const nextBase = Number(nextPlan.base) || 0;
        const nextLimit = Number(nextPlan.pointLimit) || 0;
        const nextPerPoint = Number(nextPlan.perPoint) || 0;

        const nextExtra = nextLimit > 0 ? Math.max(0, agencias - nextLimit) : 0;
        const nextSubtotal = nextBase + (nextExtra * nextPerPoint);
        const nextFinal = isAnnual ? nextSubtotal * 0.85 : nextSubtotal;

        // Se activa recomendación cuando el subtotal actual se acerca (>= 85% de la base del siguiente) o supera el siguiente plan
        const threshold = nextBase * 0.85;

        if (subtotal >= threshold) {
          recommendationBox.className = 'calc-recommendation-card state-upgrade';

          if (nextSubtotal <= subtotal) {
            // El usuario paga lo mismo o INCLUSO MENOS en el plan superior (caso de muchas agencias en plan básico)
            const diffAhorro = Math.round(subtotal - nextSubtotal);
            const ahorroText = diffAhorro > 0 ? ` (¡Ahorras $${diffAhorro} USD/mes!)` : ' (Mismo costo mensual)';
            recommendationBox.innerHTML = `
              <div class="recom-badge-row">
                <span class="recom-title">💡 ¡Te conviene el Plan ${nextPlan.name}!</span>
                <span class="recom-tag recom-tag-save">MÁXIMO VALOR</span>
              </div>
              <div class="recom-desc">
                Con tus <b>${agencias} agencias</b>, en <b>${nextPlan.name}</b> pagarías solo <b>$${Math.round(nextFinal)} USD/mes</b>${ahorroText}, con hasta <b>${nextLimit} agencias incluidas</b> y <b>${nextPlan.modules}</b>.
              </div>
              <button type="button" class="btn-upgrade-recom" onclick="window.setCalculatorPlan('${nextKey}')">
                ⚡ Cambiar a Plan ${nextPlan.name}
              </button>
            `;
          } else {
            // Está muy cerca del siguiente plan (por poca diferencia accede a muchas más ventajas y capacidad)
            const diffExtra = Math.round(nextSubtotal - subtotal);
            recommendationBox.innerHTML = `
              <div class="recom-badge-row">
                <span class="recom-title">💡 ¿Consideraste el Plan ${nextPlan.name}?</span>
                <span class="recom-tag recom-tag-upgrade">UPGRADE RECOMENDADO</span>
              </div>
              <div class="recom-desc">
                Por solo <b>+$${diffExtra} USD/mes adicionales</b> das el salto al <b>Plan ${nextPlan.name}</b>: obtienes hasta <b>${nextLimit} agencias incluidas</b> y <b>${nextPlan.modules}</b>.
              </div>
              <button type="button" class="btn-upgrade-recom" onclick="window.setCalculatorPlan('${nextKey}')">
                🚀 Subir a Plan ${nextPlan.name}
              </button>
            `;
          }
        } else {
          // El usuario está cómodamente dentro de la capacidad de su plan
          recommendationBox.className = 'calc-recommendation-card state-optimal';
          const pct = limitAgencias > 0 ? Math.min(100, Math.round((agencias / limitAgencias) * 100)) : 100;
          recommendationBox.innerHTML = `
            <div class="recom-badge-row">
              <span class="recom-title">✅ Plan Ideal para tu Red</span>
              <span class="recom-tag recom-tag-optimal">${pct}% Capacidad</span>
            </div>
            <div class="recom-desc">
              Utilizas <b>${agencias} de ${limitAgencias} agencias</b> incluidas en tu plan. Tienes <b>${planInfo.modules}</b> activos y soporte prioritario garantizado.
            </div>
            <div class="recom-progress-bar-bg">
              <div class="recom-progress-bar-fill" style="width: ${pct}%; background: #4ade80;"></div>
            </div>
          `;
        }
      } else {
        // Plan Elite Enterprise (máximo nivel)
        recommendationBox.className = 'calc-recommendation-card state-elite';
        const pct = limitAgencias > 0 ? Math.min(100, Math.round((agencias / limitAgencias) * 100)) : 100;
        recommendationBox.innerHTML = `
          <div class="recom-badge-row">
            <span class="recom-title">👑 Máxima Cobertura Empresarial</span>
            <span class="recom-tag recom-tag-elite">PLAN TOP</span>
          </div>
          <div class="recom-desc">
            Disfrutas del <b>100% del sistema (23/23 módulos)</b>: Auditoría Híbrida Oficial vs Taquilla, Gastos Administrativos y capacidad para hasta <b>${limitAgencias} agencias</b>.
          </div>
          <div class="recom-progress-bar-bg">
            <div class="recom-progress-bar-fill" style="width: ${pct}%; background: #a78bfa;"></div>
          </div>
        `;
      }
    }

    // Configurar botón de contratación directa
    if (hireBtn) {
      hireBtn.onclick = () => {
        if (typeof window.openRegistrationModal === 'function') {
          window.openRegistrationModal(planInfo.name, agencias);
        } else if (typeof window.openDemoModal === 'function') {
          window.openDemoModal(planInfo.name);
        }
      };
    }
  };

  // Función para actualizar precios en las tarjetas según Facturación Mensual / Anual
  const updateCardPrices = () => {
    const priceBasico = document.getElementById('price-basico');
    const pricePro = document.getElementById('price-pro');
    const priceElite = document.getElementById('price-elite');

    const basicoBase = isAnnual ? Math.round(PLAN_RATES.basico.base * 0.85) : PLAN_RATES.basico.base;
    const proBase = isAnnual ? Math.round(PLAN_RATES.profesional.base * 0.85) : PLAN_RATES.profesional.base;
    const eliteBase = isAnnual ? Math.round(PLAN_RATES.elite.base * 0.85) : PLAN_RATES.elite.base;

    if (priceBasico) priceBasico.innerHTML = `$${basicoBase}<span>/mes</span>`;
    if (pricePro) pricePro.innerHTML = `$${proBase}<span>/mes</span>`;
    if (priceElite) priceElite.innerHTML = `$${eliteBase}<span>/mes</span>`;
  };

  // Función para sincronizar datos del catálogo con la UI
  const applyCatalogToUI = (catalog) => {
    if (!catalog || typeof catalog !== 'object') return;

    // Localizar planes en el catálogo dinámico
    for (const [name, data] of Object.entries(catalog)) {
      const norm = name.toLowerCase().trim();
      let targetKey = null;
      if (norm.includes('basic') || norm.includes('básic')) targetKey = 'basico';
      else if (norm.includes('profesional') || norm.includes('pro')) targetKey = 'profesional';
      else if (norm.includes('elite') || norm.includes('élit') || norm.includes('enterprise')) targetKey = 'elite';

      if (targetKey && PLAN_RATES[targetKey]) {
        if (data.costo_base !== undefined && data.costo_base !== null) {
          PLAN_RATES[targetKey].base = Number(data.costo_base);
        }
        if (data.costo_por_punto !== undefined && data.costo_por_punto !== null) {
          PLAN_RATES[targetKey].perPoint = Number(data.costo_por_punto);
        }
        if (data.limite_puntos !== undefined && data.limite_puntos !== null) {
          PLAN_RATES[targetKey].pointLimit = Number(data.limite_puntos);
        }
        if (data.descripcion) {
          PLAN_RATES[targetKey].desc = data.descripcion;
        }
        if (Array.isArray(data.modulos)) {
          PLAN_RATES[targetKey].rawModules = data.modulos;
          PLAN_RATES[targetKey].modules = `${data.modulos.length} / 23 módulos`;
        }
      }
    }

    // 1. Actualizar precios de tarjetas
    updateCardPrices();

    // 2. Actualizar etiquetas de Costo / Punto en tarjetas
    const pointTagBasico = document.getElementById('point-cost-basico');
    const pointTagPro = document.getElementById('point-cost-pro');
    const pointTagElite = document.getElementById('point-cost-elite');

    const formatPointText = (val) => {
      const n = Number(val);
      return `+ $${n.toFixed(2)} USD por punto adicional`;
    };

    if (pointTagBasico) pointTagBasico.textContent = formatPointText(PLAN_RATES.basico.perPoint);
    if (pointTagPro) pointTagPro.textContent = formatPointText(PLAN_RATES.profesional.perPoint);
    if (pointTagElite) pointTagElite.textContent = formatPointText(PLAN_RATES.elite.perPoint);

    // 2.1 Actualizar badges de límite de agencias en tarjetas
    const formatLimitBadge = (lim) => {
      const n = Number(lim !== undefined && lim !== null ? lim : 0);
      if (n === 0) return 'Agencias Ilimitadas';
      return `Hasta ${n} agencias`;
    };

    const limitValBasico = document.getElementById('point-limit-val-basico');
    const limitValPro = document.getElementById('point-limit-val-pro');
    const limitValElite = document.getElementById('point-limit-val-elite');
    if (limitValBasico) limitValBasico.textContent = formatLimitBadge(PLAN_RATES.basico.pointLimit);
    if (limitValPro) limitValPro.textContent = formatLimitBadge(PLAN_RATES.profesional.pointLimit);
    if (limitValElite) limitValElite.textContent = formatLimitBadge(PLAN_RATES.elite.pointLimit);

    // 2.2 Actualizar fila de límite en la matriz comparativa
    const mLimitBasico = document.getElementById('matrix-limit-basico');
    const mLimitPro = document.getElementById('matrix-limit-pro');
    const mLimitElite = document.getElementById('matrix-limit-elite');
    if (mLimitBasico) mLimitBasico.textContent = formatLimitBadge(PLAN_RATES.basico.pointLimit);
    if (mLimitPro) mLimitPro.textContent = formatLimitBadge(PLAN_RATES.profesional.pointLimit);
    if (mLimitElite) mLimitElite.textContent = formatLimitBadge(PLAN_RATES.elite.pointLimit);

    // 3. Actualizar descripciones de planes
    const descBasico = document.getElementById('plan-desc-basico');
    const descPro = document.getElementById('plan-desc-pro');
    const descElite = document.getElementById('plan-desc-elite');
    if (descBasico && PLAN_RATES.basico.desc) descBasico.textContent = PLAN_RATES.basico.desc;
    if (descPro && PLAN_RATES.profesional.desc) descPro.textContent = PLAN_RATES.profesional.desc;
    if (descElite && PLAN_RATES.elite.desc) descElite.textContent = PLAN_RATES.elite.desc;

    // 4. Actualizar contadores de módulos en tarjetas
    const modCountBasico = document.getElementById('modules-count-basico');
    const modCountPro = document.getElementById('modules-count-pro');
    const modCountElite = document.getElementById('modules-count-elite');
    if (modCountBasico) modCountBasico.textContent = `${PLAN_RATES.basico.rawModules.length || 16} / 23 módulos activos`;
    if (modCountPro) modCountPro.textContent = `${PLAN_RATES.profesional.rawModules.length || 21} / 23 módulos activos`;
    if (modCountElite) modCountElite.textContent = `${PLAN_RATES.elite.rawModules.length || 23} / 23 módulos activos (100% del Sistema)`;

    // 5. Actualizar pastillas de la calculadora
    const pillBasico = document.getElementById('calc-pill-price-basico');
    const pillPro = document.getElementById('calc-pill-price-pro');
    const pillElite = document.getElementById('calc-pill-price-elite');

    const formatPillPrice = (rate) => {
      const p = Number(rate.perPoint) || 0;
      const lim = rate.pointLimit && Number(rate.pointLimit) > 0 ? ` (hasta ${rate.pointLimit} ag.)` : ' (ilimitado)';
      const adicText = p > 0 ? ` + $${p}/pto adic.` : '';
      return `$${rate.base} base${lim}${adicText}`;
    };

    if (pillBasico) pillBasico.textContent = formatPillPrice(PLAN_RATES.basico);
    if (pillPro) pillPro.textContent = formatPillPrice(PLAN_RATES.profesional);
    if (pillElite) pillElite.textContent = formatPillPrice(PLAN_RATES.elite);

    // 6. Actualizar encabezados de la Matriz Comparativa
    const mHeadBasico = document.getElementById('matrix-header-basico');
    const mHeadPro = document.getElementById('matrix-header-pro');
    const mHeadElite = document.getElementById('matrix-header-elite');
    if (mHeadBasico) mHeadBasico.textContent = `Básico ($${PLAN_RATES.basico.base})`;
    if (mHeadPro) mHeadPro.textContent = `Profesional ($${PLAN_RATES.profesional.base})`;
    if (mHeadElite) mHeadElite.textContent = `Elite ($${PLAN_RATES.elite.base})`;

    // 7. Actualizar opciones en los formularios de registro
    const updateSelectOptions = (selectId) => {
      const select = document.getElementById(selectId);
      if (!select) return;
      for (let opt of select.options) {
        const val = opt.value.toLowerCase();
        if (val.includes('basic') || val.includes('básic')) {
          const lim = PLAN_RATES.basico.pointLimit && PLAN_RATES.basico.pointLimit > 0 ? `hasta ${PLAN_RATES.basico.pointLimit} ag.` : 'ilimitado';
          const pto = PLAN_RATES.basico.perPoint > 0 ? ` / +$${PLAN_RATES.basico.perPoint} pto adicional` : '';
          opt.textContent = `Plan Básico ($${PLAN_RATES.basico.base} - ${lim}${pto})`;
        } else if (val.includes('profesional') || val.includes('pro')) {
          const lim = PLAN_RATES.profesional.pointLimit && PLAN_RATES.profesional.pointLimit > 0 ? `hasta ${PLAN_RATES.profesional.pointLimit} ag.` : 'ilimitado';
          const pto = PLAN_RATES.profesional.perPoint > 0 ? ` / +$${PLAN_RATES.profesional.perPoint} pto adicional` : '';
          opt.textContent = `Plan Profesional ($${PLAN_RATES.profesional.base} - ${lim}${pto}) ⭐`;
        } else if (val.includes('elite')) {
          const lim = PLAN_RATES.elite.pointLimit && PLAN_RATES.elite.pointLimit > 0 ? `hasta ${PLAN_RATES.elite.pointLimit} ag.` : 'ilimitado';
          const pto = PLAN_RATES.elite.perPoint > 0 ? ` / +$${PLAN_RATES.elite.perPoint} pto adicional` : '';
          opt.textContent = `Plan Elite Enterprise ($${PLAN_RATES.elite.base} - ${lim}${pto}) 🏆`;
        }
      }
    };
    updateSelectOptions('inpage-lead-plan');
    updateSelectOptions('lead-plan');

    // 8. Recalcular cotizador en tiempo real
    calculateROI();
  };

  // Función para obtener catálogo en vivo desde Supabase
  const fetchLiveCatalog = async () => {
    try {
      // 1. Intentar endpoint Nginx /api/planes
      let res = await fetch('/api/planes', {
        headers: { 'Cache-Control': 'no-cache' }
      }).catch(() => null);

      // 2. Si /api/planes no está disponible (ej. local o dev), llamar a Supabase REST directamente
      if (!res || !res.ok) {
        res = await fetch(SUPABASE_REST_URL, {
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Cache-Control': 'no-cache'
          }
        }).catch(() => null);
      }

      if (res && res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0 && data[0].valor) {
          const parsed = typeof data[0].valor === 'string' ? JSON.parse(data[0].valor) : data[0].valor;
          applyCatalogToUI(parsed);
        }
      }
    } catch (err) {
      console.warn('Multibanca Express: Usando catálogo predeterminado:', err);
    }
  };

  // Event Listeners
  if (agenciasRange) {
    agenciasRange.addEventListener('input', calculateROI);
  }

  planRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      selectedPlanKey = e.target.value;
      document.querySelectorAll('.calc-plan-pill').forEach(p => p.classList.remove('active'));
      const parentPill = radio.closest('.calc-plan-pill');
      if (parentPill) parentPill.classList.add('active');
      calculateROI();
    });
  });

  if (billingToggle) {
    billingToggle.addEventListener('click', () => {
      isAnnual = !isAnnual;
      billingToggle.classList.toggle('annual', isAnnual);
      if (labelMonthly) labelMonthly.classList.toggle('active', !isAnnual);
      if (labelAnnual) labelAnnual.classList.toggle('active', isAnnual);

      updateCardPrices();
      calculateROI();
    });
  }

  window.setCalculatorPlan = (planKey) => {
    if (PLAN_RATES[planKey]) {
      selectedPlanKey = planKey;
      const targetRadio = document.querySelector(`input[name="calc-plan-choice"][value="${planKey}"]`);
      if (targetRadio) {
        targetRadio.checked = true;
        document.querySelectorAll('.calc-plan-pill').forEach(p => p.classList.remove('active'));
        const parentPill = targetRadio.closest('.calc-plan-pill');
        if (parentPill) parentPill.classList.add('active');
      }
      calculateROI();
    }
  };

  // Inicialización inmediata
  calculateROI();

  // Sincronización en vivo con la base de datos
  fetchLiveCatalog();

  // Re-sincronizar al volver a enfocar la pestaña o cada 30 segundos
  window.addEventListener('focus', fetchLiveCatalog);
  setInterval(fetchLiveCatalog, 30000);
});
