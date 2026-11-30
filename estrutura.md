backend/src/
├── store/
│   └── roomStore.js          # Map de salas, auth, saída, transferência de posse e varredor de presença/TTL
├── engine/
│   ├── deckEngine.js         # Embaralhar, montar, comprar, distribuir e reconciliar cópias do baralho
│   ├── rulesEngine.js        # Eventos, alertas de shot, estouro de marcas, votos coletivos e ciclos
│   ├── cardEffects.js        # Mapa de estratégias de efeito por carta (sem cadeia if/else)
│   └── roomSerializer.js     # Ranking e snapshot sanitizado por jogador
└── services/
    └── roomManager.js        # Fachada fina (~210 linhas) consumida por routes/rooms.js

frontend/src/
├── hooks/
│   ├── usePopupQueues.js     # Deduplicação e filas de popups (cartas usadas + shots)
│   └── useRoomSync.js        # Sessão, polling 1200ms, pagehide, ações e saída da sala
├── components/
│   ├── QuickJoinCard.jsx     # Tela de entrada rápida para links diretos #/room/CODIGO
│   ├── RoomHud.jsx           # Barra superior flutuante
│   ├── RoomBottomDock.jsx    # Doca inferior (toggle Acertei/Errei + contador de prontos)
│   └── RoomModals.jsx        # Modais e popups da sala isolados
├── pages/
│   └── Room.jsx              # Orquestrador enxuto (~140 linhas)
└── styles/
    ├── index.css             # Manifesto com a ordem explícita da cascata
    ├── tokens.css            # Variáveis :root e reset
    ├── base.css              # Botões, inputs, banner de cold start e alertas
    ├── home.css              # Tela inicial e roleta de avatar
    ├── arena.css             # Mesa oval, HUD, núcleo de rodadas e oponentes
    ├── hand-dock.css         # Leque interativo da mão (drag-to-play) e doca inferior
    ├── sidebar.css           # Painel lateral direito, placar, log e controles do dono
    ├── modals.css            # Carta interativa, popups com swipe, inspetor e catálogo 3+ colunas
    └── responsive.css        # Media queries por breakpoint