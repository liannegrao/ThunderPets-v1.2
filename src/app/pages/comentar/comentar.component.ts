import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DepoimentoService } from '../../services/depoimento.service';
import { DialogService } from '../../services/dialog.service';

@Component({
  selector: 'app-comentar',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './comentar.component.html',
  styleUrl: './comentar.component.css'
})
export class ComentarComponent implements OnInit {

  comentarioForm!: FormGroup;
  selectedFile: File | null = null;
  selectedFileName: string | null = null;
  isSubmitting = false;

  constructor(private fb: FormBuilder, private router: Router, private depoimentoService: DepoimentoService, private dialog: DialogService) {
    this.comentarioForm = this.createComentarioForm();
  }

  ngOnInit() {}

  createComentarioForm(): FormGroup {
    return this.fb.group({
      nome: ['', Validators.required],
      depoimento: ['', [Validators.required, Validators.minLength(10)]],
      fotoUrl: ['']
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedFile = file;
      this.selectedFileName = file.name;
      const reader = new FileReader();
      reader.onload = () => {
        this.comentarioForm.patchValue({ fotoUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  }

  onSubmit(): void {
    if (this.isSubmitting) {
      return;
    }

    if (!this.comentarioForm.valid) {
      this.dialog.aviso('Por favor, preencha todos os campos corretamente.');
      return;
    }

    const formValue = this.comentarioForm.value;
    this.isSubmitting = true;

    this.depoimentoService.criarDepoimento({
      comentario: formValue.depoimento
    }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.dialog.sucesso('Depoimento enviado com sucesso! Obrigado por compartilhar sua experiência.');
        this.router.navigate(['/']);
      },
      error: () => {
        this.isSubmitting = false;
        this.dialog.erro('Não foi possível enviar o depoimento.');
      }
    });
  }

  voltarAoInicio(): void {
    this.router.navigate(['/']);
  }
}
