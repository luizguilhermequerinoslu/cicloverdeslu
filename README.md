# Cicloverdeslu

Crie uma plataforma robusta de gestão e rastreabilidade chamada "CicloVerde SLU", focada em transparência e eficiência para os servidores do Serviço de Limpeza Urbana. Utilize uma paleta de cores inspirada na sustentabilidade, com tons de verde oliva (#365314) como cor primária, cinza industrial (#F1F5F9) para fundos, e toques de azul oceano (#0284C7) para destacar indicadores de sucesso e incentivos. A tipografia deve ser Sans-Serif, preferencialmente Inter, para garantir legibilidade técnica em relatórios e dashboards.

Na tela inicial, apresente um "Mapa de Rastreabilidade Operacional" que utiliza o Lucide MapPin para marcar pontos de coleta ativos em tempo real, sobrepostos a uma interface limpa. O painel lateral deve ser um menu elegante em tom escuro (zinc-900), contendo links para "Painel Geral", "Manifestos de Coleta", "Unidades de Triagem", "Relatórios de Destinação" e "Auditoria Blockchain". Cada manifestação de resíduo deve ser exibida como um card com status dinâmico (badge) variando entre "Em Coleta", "Em Trânsito", "Triado" e "Destinado".

O fluxo de coleta deve ser estruturado em etapas progressivas usando o componente Stepper do Shadcn/UI, onde o servidor registra primeiro a identificação da equipe, seguida pelo GPS do caminhão e o tipo de resíduo. Para a pesagem, crie um formulário interativo com campos de entrada para "Peso Bruto" e "Tara", calculando automaticamente o "Peso Líquido" com feedback visual imediato. Cada etapa deve permitir o upload de fotos via Storage do Supabase, com um botão flutuante de "Validar Registro" que dispara o salvamento e simula a imutabilidade do registro na rede Blockchain através de um log de auditoria.

Para a persistência de dados no Supabase, defina as tabelas: `coletas` (id, equipe_id, timestamp, localizacao, tipo_residuo), `pesagens` (id, coleta_id, peso_bruto, tara, peso_liquido), `triagem` (id, coleta_id, papel, plastico, vidro, metal, organicos, rejeito) e `destinacao` (id, coleta_id, entidade_recebedora, comprovante_url). Implemente RLS (Row Level Security) para garantir que apenas servidores autorizados do SLU acessem os dados sensíveis, utilizando a autenticação do Supabase integrada ao sistema.

O dashboard de métricas deve conter gráficos simplificados mostrando a "Eficiência de Reciclagem" e os "Incentivos Ambientais Gerados". Use o componente Card do Shadcn para exibir valores em destaque com ícones do Lucide, como Recycle para material recuperado e TrendingUp para incentivos financeiros. Adicione estados de carregamento com o Skeleton do Shadcn durante a busca dos dados e toasts de confirmação como "✅ Registro de pesagem validado com sucesso!" e "❌ Falha na conexão. Tente novamente." após cada operação crítica.

Certifique-se de que o design seja totalmente responsivo. Em dispositivos móveis, a interface deve adaptar-se para que todos os botões de ação (como "Iniciar Coleta" ou "Finalizar Destinação") fiquem na "thumb zone" (parte inferior da tela), garantindo que o servidor em campo possa operar o sistema com apenas uma mão. O layout não deve usar grids padrão, mas sim composições que destaquem os dados operacionais através de cards com leve sombra e bordas arredondadas, mantendo uma hierarquia visual que prioriza a agilidade na inserção de dados.

CHECKLIST DE VERIFICAÇÃO:

- [ ] O verde oliva (#365314) está definido como cor primária em todos os CTAs?

- [ ] O sistema de rastreabilidade (coleta, transporte, pesagem, triagem, destinação) está completo no fluxo?

- [ ] Os componentes Shadcn/UI (Button, Card, Input, Toast, Skeleton) foram utilizados?

- [ ] As tabelas do Supabase (coletas, pesagens, triagem, destinacao) foram especificadas com RLS?

- [ ] O design mobile-first garante acesso facilitado à "thumb zone"?

- [ ] A experiência de auditoria com o conceito de Blockchain está clara na interface?

- [ ] O sistema respeita as regras de performance, sem N+1 nas queries do Supabase?

- [ ] A interface evita layouts genéricos, focando em usabilidade operacional para o SLU?

---

📝 Gerado com GeraPrompt FREE - geraprompt.com.br

⚡ Upgrade para Pro para remover esta marca

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://cicloverdeslu.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0b11f0d7-a803-5557-b9e9-5f993e85a627).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
