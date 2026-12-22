import { DialogService, EstadoDialogo } from './dialog.service';

describe('DialogService', () => {
  let dialog: DialogService;
  let estadoAtual: EstadoDialogo | null;

  beforeEach(() => {
    dialog = new DialogService();
    estadoAtual = null;
    dialog.estado$.subscribe(estado => {
      estadoAtual = estado;
    });
  });

  async function esperarAbertura(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
  }

  it('does not confirm when the user cancels', async () => {
    const pending = dialog.confirmar({
      titulo: 'Rejeitar solicitação',
      mensagem: 'Deseja rejeitar esta solicitação?',
      confirmar: 'Rejeitar',
      variante: 'rejeicao'
    });

    await esperarAbertura();
    expect(estadoAtual?.variante).toBe('rejeicao');
    dialog.responder(false);
    await expectAsync(pending).toBeResolvedTo(false);
    expect(estadoAtual).toBeNull();
  });

  it('confirms only after the user accepts', async () => {
    const pending = dialog.confirmar({
      titulo: 'Aprovar adoção',
      mensagem: 'Deseja aprovar esta adoção?',
      confirmar: 'Aprovar',
      variante: 'aprovacao'
    });

    await esperarAbertura();
    expect(estadoAtual?.variante).toBe('aprovacao');
    dialog.responder(true);
    await expectAsync(pending).toBeResolvedTo(true);
  });

  it('uses danger styling for irreversible actions', async () => {
    const pending = dialog.confirmarIrreversivel({
      titulo: 'Excluir animal',
      mensagem: 'Deseja excluir Luna?'
    });

    await esperarAbertura();
    expect(estadoAtual?.modo).toBe('irreversivel');
    expect(estadoAtual?.variante).toBe('perigo');
    dialog.responder(false);
    await expectAsync(pending).toBeResolvedTo(false);
  });

  it('uses blue styling for informational dialogs', async () => {
    const pending = dialog.informar({
      titulo: 'Aviso',
      mensagem: 'Os animais adotados devem permanecer no histórico.'
    });

    await esperarAbertura();
    expect(estadoAtual?.modo).toBe('informar');
    expect(estadoAtual?.variante).toBe('info');
    dialog.responder(true);
    await pending;
  });
});
