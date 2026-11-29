import React, { useState } from 'react';
import InteractiveCard from './InteractiveCard.jsx';

export default function DeckConfigSidebar({
  isOpen,
  onClose,
  catalog,
  deckConfig,
  totalConfiguredCards,
  onChangeCopies,
  busy
}) {
  const [costFilter, setCostFilter] = useState('all');

  if (!isOpen) return null;

  const filtered = catalog.filter(
    (c) => costFilter === 'all' || c.cost === Number(costFilter)
  );

  const handleResetDefaults = () => {
    const defaults = {};
    catalog.forEach((c) => {
      defaults[c.id] = c.defaultCopies;
    });
    onChangeCopies(defaults);
  };

  return (
    <div className="deck-modal-backdrop" onClick={onClose}>
      <section className="deck-catalog-modal" onClick={(e) => e.stopPropagation()}>
        <div className="deck-catalog-header">
          <div>
            <h2>Catálogo e Cópias do Baralho</h2>
            <p className="muted">
              Total ativo no baralho: <strong>{totalConfiguredCards}</strong> cartas • Clique em qualquer carta para ler condição e efeito
            </p>
          </div>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>

        <div className="deck-catalog-toolbar">
          <div className="filter-pills">
            {['all', '0', '1', '2', '3'].map((val) => (
              <button
                key={val}
                className={`pill ${costFilter === val ? 'active' : ''}`}
                onClick={() => setCostFilter(val)}
              >
                {val === 'all' ? 'Todas (18)' : `Custo ${val}`}
              </button>
            ))}
          </div>

          <button
            className="btn-secondary btn-sm"
            disabled={busy}
            onClick={handleResetDefaults}
          >
            Restaurar Padrão (54 cartas)
          </button>
        </div>

        <div className="deck-catalog-grid">
          {filtered.map((card) => {
            const copies = deckConfig[card.id] ?? card.defaultCopies;
            return (
              <article
                key={card.id}
                className={`deck-catalog-item ${copies === 0 ? 'is-zero' : ''}`}
              >
                <div className="deck-catalog-art">
                  <InteractiveCard card={card} size="fluid" />
                </div>

                <div className="deck-catalog-footer">
                  <div className="deck-catalog-meta">
                    <strong>{card.name}</strong>
                    <span className="muted">Padrão: {card.defaultCopies}x</span>
                  </div>

                  <div className="qty-stepper">
                    <button
                      disabled={busy || copies <= 0}
                      onClick={() => onChangeCopies({ [card.id]: Math.max(0, copies - 1) })}
                    >
                      −
                    </button>
                    <span>{copies}</span>
                    <button
                      disabled={busy || copies >= 20}
                      onClick={() => onChangeCopies({ [card.id]: Math.min(20, copies + 1) })}
                    >
                      +
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}