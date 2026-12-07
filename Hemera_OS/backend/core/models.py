import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models

class School(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    nome = models.CharField(max_length=255)
    tipo = models.CharField(max_length=50, default='SaaS_Head', blank=True)
    tenant_id = models.UUIDField(default=uuid.uuid4, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta: db_table = 'core_school'
    def __str__(self): return self.nome

class CustomUser(AbstractUser):
    # Identificação
    cpf = models.CharField(max_length=14, blank=True, null=True, unique=True)
    matricula = models.CharField(max_length=50, blank=True, null=True, unique=True)
    role = models.CharField("Cargo", max_length=20, default='ALUNO') 
    
    # Contato
    telefone = models.CharField(max_length=20, blank=True, null=True)
    endereco = models.TextField(blank=True, null=True)
    cidade_natal = models.CharField(max_length=100, blank=True, null=True)
    cidade_atual = models.CharField(max_length=100, blank=True, null=True)
    
    # Perfil
    data_nascimento = models.DateField(null=True, blank=True)
    genero = models.CharField(max_length=20, blank=True)
    bio = models.TextField(blank=True)
    hobby = models.CharField(max_length=100, blank=True)
    atuacao = models.CharField("Atuação", max_length=100, blank=True)
    local_trabalho = models.CharField("Local de Trabalho", max_length=200, blank=True)
    instituicao_ensino = models.CharField("Instituição", max_length=200, blank=True)
    status_relacionamento = models.CharField(max_length=50, blank=True)

    # --- CAMPOS ESSENCIAIS PARA O SOCIAL ---
    nivel_ensino = models.CharField(max_length=20, default='medio', null=True, blank=True)
    fase_vida = models.CharField(max_length=20, default='JOVEM', null=True, blank=True)

    # SaaS / Sistema
    school = models.ForeignKey('School', on_delete=models.SET_NULL, null=True, blank=True)
    turma = models.ForeignKey('pedagogico.Turma', on_delete=models.SET_NULL, null=True, blank=True)
    tenant_type = models.CharField(max_length=20, default='PUBLIC')
    tenant_id = models.UUIDField(null=True, blank=True)
    
    # Mídia
    avatar = models.ImageField(upload_to='avatars/', blank=True, null=True)
    capa = models.ImageField(upload_to='covers/', blank=True, null=True)

    # Permissões
    is_premium = models.BooleanField(default=False)
    is_gestor = models.BooleanField(default=False)
    is_aluno = models.BooleanField(default=False)
    is_professor = models.BooleanField(default=False)

    class Meta: db_table = 'core_customuser'


class MuralAviso(models.Model):
    """Aviso do mural escolar estritamente isolado por school_tenant_id e turma_id."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    school_tenant_id = models.UUIDField(db_index=True)
    turma_id = models.CharField(max_length=64, db_index=True)
    turma_ref = models.ForeignKey(
        'pedagogico.Turma',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='avisos_mural',
    )
    autor = models.ForeignKey(
        'core.CustomUser',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='avisos_publicados',
    )
    autor_nome = models.CharField(max_length=150)
    autor_role = models.CharField(max_length=20, default='professor')
    titulo = models.CharField(max_length=200)
    conteudo = models.TextField()
    fixado = models.BooleanField(default=False)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'core_mural_aviso'
        ordering = ['-fixado', '-criado_em']

    def __str__(self):
        return f"[{self.turma_id}] {self.titulo}"
