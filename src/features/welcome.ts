/** Sistema 3a: bienvenida (mensaje al unirse). El rol y el panel de verificación están en verification.ts */
import {
  ChannelType,
  type ChatInputCommandInteraction,
  type Client,
  Events,
  type Guild,
  type GuildMember,
  InteractionContextType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";
import { channelProblem } from "../health.js";
import { log } from "../log.js";
import { getValue, setValue } from "../store.js";
import type { Command, Feature, HealthCheck } from "../types.js";
import { brandEmbed, ephemeral, serverName } from "../ui.js";
import { VERIFY_EMOJI, getVerifyChannelId } from "./verification.js";

const CONFIG_KEY = "welcome";
const WAVE_EMOJI = "👋";
// Blanco: Discord toma 0xffffff como "sin color", por eso va uno apenas distinto.
const WELCOME_COLOR = 0xfffffe;
export const WELCOME_FOOTER = "Sistema de Bienvenidas";

interface WelcomeConfig {
  channelId?: string;
  /** Canal de novedades / anuncios (opcional, sale en la lista de canales del saludo). */
  newsChannelId?: string;
  /** Canal de feedback de clientes (opcional). */
  feedbackChannelId?: string;
  /** Canal de pruebas de entrega / vouches (opcional). */
  proofsChannelId?: string;
}

const getConfig = (guildId: string): Promise<WelcomeConfig> => getValue<WelcomeConfig>(guildId, CONFIG_KEY, {});

// ---------- comandos ----------
const welcomeCommand: Command = {
  data: new SlashCommandBuilder()
    .setName("bienvenida")
    .setDescription("Sistema de bienvenida")
    .setContexts(InteractionContextType.Guild)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((s) =>
      s
        .setName("config")
        .setDescription("Define el canal donde se saluda a quien se une")
        .addChannelOption((o) =>
          o
            .setName("canal")
            .setDescription("Canal de bienvenidas")
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true),
        )
        .addChannelOption((o) =>
          o.setName("novedades").setDescription("Canal de novedades o anuncios (sale en el saludo)").addChannelTypes(ChannelType.GuildText),
        )
        .addChannelOption((o) =>
          o.setName("feedback").setDescription("Canal de feedback de clientes (sale en el saludo)").addChannelTypes(ChannelType.GuildText),
        )
        .addChannelOption((o) =>
          o.setName("pruebas").setDescription("Canal de pruebas / vouches (sale en el saludo)").addChannelTypes(ChannelType.GuildText),
        ),
    )
    .addSubcommand((s) =>
      s.setName("simular").setDescription("[Prueba] Manda el mensaje de bienvenida como si te acabaras de unir"),
    )
    .toJSON(),

  async execute(interaction: ChatInputCommandInteraction): Promise<void> {
    const guild = interaction.guild;
    if (!guild) return;
    const sub = interaction.options.getSubcommand();

    if (sub === "config") {
      const canal = interaction.options.getChannel("canal", true);
      const cfg = await getConfig(guild.id);
      const next: WelcomeConfig = {
        ...cfg,
        channelId: canal.id,
        newsChannelId: interaction.options.getChannel("novedades")?.id ?? cfg.newsChannelId,
        feedbackChannelId: interaction.options.getChannel("feedback")?.id ?? cfg.feedbackChannelId,
        proofsChannelId: interaction.options.getChannel("pruebas")?.id ?? cfg.proofsChannelId,
      };
      await setValue(guild.id, CONFIG_KEY, next satisfies WelcomeConfig);
      const problem = await channelProblem(guild, canal.id);
      await interaction.reply(
        ephemeral(
          `✅ **Bienvenida configurada.**\n📢 Canal: <#${canal.id}>` +
            (problem ? `\n\n⚠️ Ojo: ${problem}. Hasta que lo arregles no voy a poder saludar.` : "\n\nProbalo con `/bienvenida simular`."),
        ),
      );
      return;
    }

    // sub === "simular"
    const cfg = await getConfig(guild.id);
    if (!cfg.channelId) {
      await interaction.reply(ephemeral("⚠️ Primero elegí el canal con `/bienvenida config`."));
      return;
    }
    await onMemberAdd(interaction.member as GuildMember);
    await interaction.reply(ephemeral(`✅ Mensaje de bienvenida mandado a <#${cfg.channelId}> (modo prueba).`));
  },
};

// ---------- evento: alguien se une ----------
async function onMemberAdd(member: GuildMember): Promise<void> {
  const cfg = await getConfig(member.guild.id);
  if (!cfg.channelId) return;
  const channel = await member.guild.channels.fetch(cfg.channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText) {
    log.warn("bienvenida", `El canal de bienvenidas de ${member.guild.name} ya no existe (revisá /bienvenida config).`);
    return;
  }

  const verifyChannelId = await getVerifyChannelId(member.guild.id);
  const name = await serverName(member.guild);
  const steps: string[] = [];
  if (verifyChannelId) {
    steps.push(`${VERIFY_EMOJI} **Verificación:** pasa por <#${verifyChannelId}> y verifícate para acceder al resto de los canales.`);
  }
  if (cfg.newsChannelId) {
    steps.push(`📢 **Información importante:** visita <#${cfg.newsChannelId}> para estar al día con las últimas novedades y evitar cualquier inconveniente.`);
  }
  const trust = [cfg.feedbackChannelId, cfg.proofsChannelId].filter((id): id is string => Boolean(id)).map((id) => `<#${id}>`);
  if (trust.length > 0) {
    steps.push(`🤝 **Comunidad y confianza:** no te pierdas ${trust.join(" y ")} para conocer nuestras ventas positivas y fortalecer la confianza dentro de nuestro servidor.`);
  }
  const guide =
    steps.length > 0
      ? `\n\n🔍 ¡Atención! Para asegurar una experiencia fluida y sin problemas, te invitamos a visitar los siguientes canales:\n\n` +
        steps.map((line, idx) => `**${idx + 1} -** ${line}`).join("\n\n")
      : "";
  const embed = (await brandEmbed(member.guild))
    .setColor(WELCOME_COLOR)
    .setTitle("Bienvenido")
    .setDescription(
      `**¡Hola <@${member.id}>, estamos encantados de tenerte en __${name}__!**${guide}\n\n` +
        `${WAVE_EMOJI} Eres el miembro **#${member.guild.memberCount}**.`,
    )
    .setAuthor({ name: member.user.username, iconURL: member.user.displayAvatarURL() })
    .setThumbnail(member.user.displayAvatarURL())
    .setFooter({ text: WELCOME_FOOTER, iconURL: member.client.user.displayAvatarURL() });
  await channel
    .send({ embeds: [embed] })
    .catch((err) => log.error("bienvenida", `No pude saludar a ${member.user.tag} en ${member.guild.name}`, err));
}

async function checkHealth(guild: Guild): Promise<HealthCheck> {
  const cfg = await getConfig(guild.id);
  if (!cfg.channelId) return { label: "Bienvenida", ok: false, detail: "no configurada (falta `/bienvenida config`)" };
  const problem = await channelProblem(guild, cfg.channelId);
  if (problem) return { label: "Bienvenida", ok: false, detail: problem };
  return { label: "Bienvenida", ok: true, detail: `canal <#${cfg.channelId}>` };
}

export const welcome: Feature = {
  name: "welcome",
  commands: [welcomeCommand],
  checkHealth,
  register(client: Client): void {
    client.on(Events.GuildMemberAdd, (member) => {
      onMemberAdd(member).catch((err) => log.error("bienvenida", "Error al dar la bienvenida", err));
    });
  },
};
