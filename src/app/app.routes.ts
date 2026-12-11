
import { Routes } from '@angular/router';

import { HomeComponent } from './componente/home/home.component';
import { LoginComponent } from './componente/login/login.component';

import { CadastrarPetComponent } from './pages/cadastrar-pet/cadastrar-pet.component';
import { ComentarComponent } from './pages/comentar/comentar.component';

import { PainelMediadorComponent } from './componente/painel-mediador/painel-mediador.component';
import { PainelAdotanteComponent } from './componente/painel-adotante/painel-adotante.component';
import { PainelDoadorComponent } from './componente/painel-doador/painel-doador.component';

import { AuthGuard } from './guards/auth.guard';

export const routes: Routes = [

  // =====================================
  // PÁGINA INICIAL
  // =====================================

  {
    path: '',
    component: HomeComponent
  },

  // Listagem pública. O painel do adotante continua protegido.
  {
    path: 'adotar',
    component: PainelAdotanteComponent,
    data: {
      listagemPublica: true
    }
  },

  // =====================================
  // LOGIN E CADASTRO
  // =====================================

  {
    path: 'auth',
    component: LoginComponent
  },

  // =====================================
  // CADASTRAR ANIMAL - DOADOR
  // =====================================

  {
    path: 'cadastrar-pet',
    component: CadastrarPetComponent,
    canActivate: [AuthGuard],
    data: {
      roles: ['doador']
    }
  },

  // =====================================
  // PAINEL DO MEDIADOR
  // =====================================

  {
    path: 'painel-mediador',
    component: PainelMediadorComponent,
    canActivate: [AuthGuard],
    data: {
      roles: ['mediador']
    }
  },

  // =====================================
  // PAINEL DO DOADOR
  // =====================================

  {
    path: 'meu-painel',
    component: PainelDoadorComponent,
    canActivate: [AuthGuard],
    data: {
      roles: ['doador']
    }
  },

  // =====================================
  // PAINEL DO ADOTANTE
  // =====================================

  {
    path: 'painel-adotante',
    component: PainelAdotanteComponent,
    canActivate: [AuthGuard],
    data: {
      roles: ['adotante']
    }
  },

  // =====================================
  // DEPOIMENTOS
  // =====================================

  {
    path: 'comentar',
    component: ComentarComponent,
    canActivate: [AuthGuard],
    data: {
      roles: [
        'adotante',
        'doador',
        'mediador'
      ]
    }
  },

  // =====================================
  // REDIRECIONAMENTOS
  // =====================================

  {
    path: 'doar',
    redirectTo: 'comentar',
    pathMatch: 'full'
  },

  {
    path: 'voluntario',
    redirectTo: 'meu-painel',
    pathMatch: 'full'
  },

  // =====================================
  // PÁGINA NÃO ENCONTRADA
  // =====================================

  {
    path: '**',
    redirectTo: ''
  }

];
