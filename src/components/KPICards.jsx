import React from 'react';
import { DollarSign, ShoppingBag, Clock } from 'lucide-react';

const KPI_ICONS = {
  'total-revenue': DollarSign,
  'total-orders': ShoppingBag,
  'avg-delivery': Clock
};

export default function KPICards({ kpis }) {
  return (
    <div className="kpis-container-wrapper">
      <div className="kpi-cards-grid">
        {kpis.map(kpi => {
          const Icon = KPI_ICONS[kpi.id] || DollarSign;
          return (
            <div key={kpi.id} className="glass-panel kpi-card">
              <div className="kpi-left">
                <span className="kpi-label">{kpi.label}</span>
                <div className="kpi-value-row">
                  <span className="kpi-value">{kpi.formatted}</span>
                </div>
              </div>
              <div className="kpi-icon-container">
                <Icon size={20} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
