import uuid
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0002_initial'),
        ('pedagogico', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='MuralAviso',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('school_tenant_id', models.UUIDField(db_index=True)),
                ('turma_id', models.CharField(db_index=True, max_length=64)),
                ('autor_nome', models.CharField(max_length=150)),
                ('autor_role', models.CharField(default='professor', max_length=20)),
                ('titulo', models.CharField(max_length=200)),
                ('conteudo', models.TextField()),
                ('fixado', models.BooleanField(default=False)),
                ('criado_em', models.DateTimeField(auto_now_add=True)),
                (
                    'autor',
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name='avisos_publicados',
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    'turma_ref',
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name='avisos_mural',
                        to='pedagogico.turma',
                    ),
                ),
            ],
            options={
                'db_table': 'core_mural_aviso',
                'ordering': ['-fixado', '-criado_em'],
            },
        ),
    ]
