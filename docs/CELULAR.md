# Usar no celular

## Instalar no computador (modo local)

1. Dê dois cliques em `iniciar.bat` (ou rode `npm run local`). O app abre em http://localhost:5173.
2. No Chrome ou Edge, clique no ícone de instalar na barra de endereço (ou menu ⋮ → "Instalar Planner UFMG").
3. Depois de instalado, o app abre mesmo com a janela do `iniciar.bat` fechada e sem internet.
   Os dados continuam no navegador, ligados a `http://localhost:5173`: por isso a porta é fixa.

O service worker guarda só os arquivos do app (HTML, JS, CSS, ícones). Notas, rotina e concursos
ficam no localStorage; mapas de oferta, no IndexedDB; PDFs nunca são guardados.

## Abrir no celular pela mesma rede Wi-Fi

1. No computador, rode `npm run celular` (é `vite build && vite preview --host`, porta 5173).
2. Descubra o IP do computador: no Windows, `ipconfig` → "Endereço IPv4" (algo como 192.168.0.12).
3. No celular, conectado ao mesmo Wi-Fi, abra `http://192.168.0.12:5173`.
4. Se o Windows perguntar sobre o firewall, libere **só "Redes privadas"**.
5. Quando terminar, feche a janela do terminal (Ctrl+C).

### Limitações

- **Os dados não são os mesmos do computador.** Para o navegador, `http://192.168.0.12:5173` é
  outro site: o celular começa vazio. Use "Baixar backup" no computador e "Importar" no celular,
  ou ative o Supabase para sincronizar.
- **Não instala nem funciona offline.** Service worker exige HTTPS (ou localhost). Pelo IP da rede,
  o celular só abre o app enquanto o computador estiver servindo.
- Para instalar de verdade no celular: publique no Vercel (HTTPS, ver `docs/DEPLOY.md`) e use
  "Adicionar à tela inicial".

### Riscos

- **Qualquer aparelho na mesma rede abre o app** enquanto o comando estiver rodando. Ele vê o app
  vazio (seus dados ficam no seu navegador), mas vê que o serviço existe.
- **O tráfego é HTTP, sem criptografia.** Alguém na mesma rede pode ver ou alterar o que o celular
  baixa e, em tese, injetar código que leia os dados guardados no navegador do celular.
- **Use só em rede de casa.** Nada de Wi-Fi público, de café ou da universidade.
- **Use `npm run celular`, não `npm run dev -- --host`.** O servidor de desenvolvimento do Vite tem
  falhas conhecidas (leitura de arquivos do computador, pedidos de outros sites, vazamento de hash
  de senha no Windows) que o `npm audit` aponta e que só se corrigem com a versão maior do Vite.
  O `preview` serve só a pasta `dist`.
- Feche o servidor quando terminar.
