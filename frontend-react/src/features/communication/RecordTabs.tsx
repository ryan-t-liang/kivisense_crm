import { useState, type ReactNode } from "react";
import {
  Button,
  Empty,
  Input,
  Modal,
  Select,
  TextArea,
  Toast,
  Upload,
} from "@/components/crm/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Mail as IconMail,
  Pencil as IconEdit,
  Plus as IconPlus,
  Trash2 as IconDelete,
  Upload as IconUpload,
} from "lucide-react";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { FormSideSheet, StatusTag } from "@/components/CrmUi";
import { useCrm } from "@/stores/crm-store";
import { getAssignableOwnersForDistributor } from "@/stores/crm-model";
import type { Activity, CrmTask, EmailMessage } from "@/types/crm";
import { dateTime } from "@/utils/format";
import { useOptionalLanguage } from "@/i18n/LanguageProvider";
import { getActiveLocale, translateText } from "@/i18n/locale";

type EntityType = Extract<Activity["entityType"], "LEAD" | "DEAL">;
type RecordEntityType = Activity["entityType"];

export function RecordTabs({
  entityType,
  entityId,
  contactId,
  distributorId,
  dataPanel,
  dataTitle,
  dataDescription,
}: {
  entityType: EntityType;
  entityId: string;
  contactId: string;
  distributorId: string;
  dataPanel: ReactNode;
  dataTitle?: string;
  dataDescription?: string;
}) {
  const locale = useOptionalLanguage()?.locale ?? getActiveLocale();
  const labels =
    locale === "en-US"
      ? {
          activity: "Activity",
          emails: "Emails",
          comments: "Comments",
          data: "Data",
          calls: "Calls",
          tasks: "Tasks",
          notes: "Notes",
          attachments: "Attachments",
          activityTitle: "Activity History",
          activityDescription:
            "Status changes and customer touchpoints for this record.",
        }
      : {
          activity: "活动",
          emails: "邮件",
          comments: "评论",
          data: "资料",
          calls: "电话",
          tasks: "任务",
          notes: "笔记",
          attachments: "附件",
          activityTitle: "活动记录",
          activityDescription: "当前记录的状态变化与客户跟进记录。",
        };
  return (
    <Tabs className="record-tabs" defaultValue="activity">
      <TabsList
        aria-label={locale === "en-US" ? "Record sections" : "记录分区"}
      >
        <TabsTrigger value="activity">{labels.activity}</TabsTrigger>
        <TabsTrigger value="emails">{labels.emails}</TabsTrigger>
        <TabsTrigger value="comments">{labels.comments}</TabsTrigger>
        <TabsTrigger value="data">{labels.data}</TabsTrigger>
        <TabsTrigger value="calls">{labels.calls}</TabsTrigger>
        <TabsTrigger value="tasks">{labels.tasks}</TabsTrigger>
        <TabsTrigger value="notes">{labels.notes}</TabsTrigger>
        <TabsTrigger value="attachments">{labels.attachments}</TabsTrigger>
      </TabsList>
      <TabsContent value="activity">
        <RecordPanel
          title={labels.activityTitle}
          description={labels.activityDescription}
        >
          <ActivityTimeline entityType={entityType} entityId={entityId} />
        </RecordPanel>
      </TabsContent>
      <TabsContent value="emails">
        <Emails entityType={entityType} entityId={entityId} />
      </TabsContent>
      <TabsContent value="comments">
        <Comments entityType={entityType} entityId={entityId} />
      </TabsContent>
      <TabsContent value="data">
        <RecordPanel
          title={dataTitle ? translateText(dataTitle) : labels.data}
          description={dataDescription ? translateText(dataDescription) : undefined}
        >
          {dataPanel}
        </RecordPanel>
      </TabsContent>
      <TabsContent value="calls">
        <Calls
          entityType={entityType}
          entityId={entityId}
          contactId={contactId}
          distributorId={distributorId}
        />
      </TabsContent>
      <TabsContent value="tasks">
        <Tasks
          entityType={entityType}
          entityId={entityId}
          distributorId={distributorId}
        />
      </TabsContent>
      <TabsContent value="notes">
        <EntityNotes entityType={entityType} entityId={entityId} />
      </TabsContent>
      <TabsContent value="attachments">
        <EntityAttachments entityType={entityType} entityId={entityId} />
      </TabsContent>
    </Tabs>
  );
}

function RecordPanel({
  title,
  description: _description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="record-tab-card">
      <CardHeader className="record-tab-card-header">
        <div>
          <CardTitle>{title}</CardTitle>
        </div>
        {action}
      </CardHeader>
      <CardContent className="record-tab-card-content">{children}</CardContent>
    </Card>
  );
}

function Emails({
  entityType,
  entityId,
}: {
  entityType: EntityType;
  entityId: string;
}) {
  const { state, sendEmail, currentUser, canWrite } = useCrm();
  const [open, setOpen] = useState(false);
  const [showCopies, setShowCopies] = useState(false);
  const [form, setForm] = useState({
    to: "",
    cc: "",
    bcc: "",
    subject: "",
    body: "",
    attachmentNames: [] as string[],
  });
  const rows = state.emails
    .filter(
      (item) => item.entityType === entityType && item.entityId === entityId,
    )
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  const reply = (message?: EmailMessage, all = false) => {
    const reference = message || rows[0];
    const recipients =
      all && reference
        ? Array.from(new Set([reference.from, ...reference.to])).filter(
            (email) => email !== currentUser.email,
          )
        : reference?.from
          ? [reference.from]
          : [];
    const subject = reference?.subject || "Product follow-up";
    setForm({
      to: recipients.join(", "),
      cc:
        all && reference
          ? reference.cc
              .filter((email) => email !== currentUser.email)
              .join(", ")
          : "",
      bcc: "",
      subject: subject.startsWith("Re:") ? subject : `Re: ${subject}`,
      body: "",
      attachmentNames: [],
    });
    setShowCopies(all);
    setOpen(true);
  };
  const submit = () => {
    if (!form.to.trim() || !form.subject.trim() || !form.body.trim()) {
      Toast.warning("请填写收件人、主题和正文");
      return;
    }
    const saved = sendEmail({
      entityType,
      entityId,
      threadId: rows[0]?.threadId || `thread-${entityId}`,
      to: form.to.split(",").map((value) => value.trim()),
      cc: form.cc ? form.cc.split(",").map((value) => value.trim()) : [],
      bcc: form.bcc ? form.bcc.split(",").map((value) => value.trim()) : [],
      subject: form.subject,
      body: form.body,
      attachmentNames: form.attachmentNames,
    });
    if (saved) {
      setOpen(false);
      Toast.success("邮件已发送");
    }
  };
  return (
    <RecordPanel
      title="邮件往来"
      description="完整模拟邮件线程，不连接外部邮箱。"
      action={
        <Button
          disabled={!canWrite}
          theme="solid"
          icon={<IconMail />}
          onClick={() => reply()}
        >
          新建邮件
        </Button>
      }
    >
      <div className="email-thread">
        {rows.length ? (
          rows.map((message) => (
            <article className="email-message" key={message.id}>
              <header>
                <div>
                  <strong>
                    {message.from === currentUser.email
                      ? currentUser.name
                      : message.from}
                  </strong>
                  <small>收件人 {message.to.join(", ")}</small>
                </div>
                <time>{dateTime(message.sentAt)}</time>
              </header>
              <h3>{message.subject}</h3>
              <p className="email-body">{message.body}</p>
              {message.attachmentNames.length > 0 && (
                <div className="attachment-chips">
                  {message.attachmentNames.map((name) => (
                    <span key={name}>{name}</span>
                  ))}
                </div>
              )}
              <footer>
                <Button
                  disabled={!canWrite}
                  theme="borderless"
                  size="small"
                  onClick={() => reply(message)}
                >
                  回复
                </Button>
                <Button
                  disabled={!canWrite}
                  theme="borderless"
                  size="small"
                  onClick={() => reply(message, true)}
                >
                  回复全部
                </Button>
              </footer>
            </article>
          ))
        ) : (
          <Empty
            title="暂无邮件"
            description="点击“新建邮件”创建一条可回复的模拟邮件线程。"
          />
        )}
      </div>
      <FormSideSheet
        visible={open}
        title="新建邮件"
        className="email-composer"
        width={720}
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="发送"
        cancelText="取消"
      >
        <div className="form-stack">
          <label>
            收件人
            <Input
              aria-label="收件人"
              value={form.to}
              onChange={(value) =>
                setForm((current) => ({ ...current, to: value }))
              }
              placeholder="name@example.com"
            />
          </label>
          <Button
            theme="borderless"
            size="small"
            onClick={() => setShowCopies((value) => !value)}
          >
            抄送 / 密送
          </Button>
          {showCopies && (
            <div className="form-grid">
              <label>
                抄送
                <Input
                  aria-label="抄送"
                  value={form.cc}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, cc: value }))
                  }
                />
              </label>
              <label>
                密送
                <Input
                  aria-label="密送"
                  value={form.bcc}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, bcc: value }))
                  }
                />
              </label>
            </div>
          )}
          <label>
            主题
            <Input
              aria-label="主题"
              value={form.subject}
              onChange={(value) =>
                setForm((current) => ({ ...current, subject: value }))
              }
            />
          </label>
          <label>
            正文
            <div className="rich-editor">
              <div className="rich-editor-toolbar" aria-label="富文本工具">
                <Button
                  size="small"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      body: `${current.body}**粗体文字**`,
                    }))
                  }
                >
                  <strong>B</strong>
                </Button>
                <Button
                  size="small"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      body: `${current.body}_斜体文字_`,
                    }))
                  }
                >
                  <em>I</em>
                </Button>
                <Button
                  size="small"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      body: `${current.body}${current.body ? "\n" : ""}• `,
                    }))
                  }
                >
                  列表
                </Button>
                <Button
                  size="small"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      body: `${current.body}${current.body ? "\n" : ""}[链接](https://)`,
                    }))
                  }
                >
                  链接
                </Button>
              </div>
              <TextArea
                aria-label="正文"
                rows={8}
                value={form.body}
                onChange={(value) =>
                  setForm((current) => ({ ...current, body: value }))
                }
              />
            </div>
          </label>
          <Upload
            action=""
            uploadTrigger="custom"
            showUploadList={false}
            onFileChange={(files) =>
              setForm((current) => ({
                ...current,
                attachmentNames: [
                  ...current.attachmentNames,
                  ...files.map((item) => item.name),
                ],
              }))
            }
          >
            <Button icon={<IconUpload />}>附件</Button>
          </Upload>
        </div>
      </FormSideSheet>
    </RecordPanel>
  );
}

function Comments({
  entityType,
  entityId,
}: {
  entityType: EntityType;
  entityId: string;
}) {
  const { state, addComment, updateComment, deleteComment, canWrite } =
    useCrm();
  const [body, setBody] = useState("");
  const [editing, setEditing] = useState("");
  const rows = state.comments.filter(
    (item) => item.entityType === entityType && item.entityId === entityId,
  );
  return (
    <RecordPanel
      title="内部评论"
      description="使用 @Name 提及团队成员；评论同时进入活动记录。"
    >
      <div className="comment-compose">
        <TextArea
          value={body}
          onChange={setBody}
          placeholder="添加内部评论，例如：@Jason 请确认下周演示时间"
          autosize={{ minRows: 3, maxRows: 6 }}
        />
        <Button
          theme="solid"
          disabled={!canWrite || !body.trim()}
          onClick={() => {
            if (addComment({ entityType, entityId, body })) setBody("");
          }}
        >
          发布评论
        </Button>
      </div>
      <div className="record-list">
        {rows.length ? (
          rows.map((item) => (
            <article key={item.id}>
              <header>
                <strong>
                  {state.users.find((user) => user.id === item.authorId)?.name}
                </strong>
                <time>{dateTime(item.createdAt)}</time>
              </header>
              {editing === item.id ? (
                <Input
                  defaultValue={item.body}
                  onEnterPress={(event) => {
                    updateComment(item.id, event.currentTarget.value);
                    setEditing("");
                  }}
                />
              ) : (
                <p>{item.body}</p>
              )}
              <footer>
                <Button
                  disabled={!canWrite}
                  theme="borderless"
                  size="small"
                  icon={<IconEdit />}
                  onClick={() => setEditing(item.id)}
                >
                  编辑
                </Button>
                <Button
                  disabled={!canWrite}
                  theme="borderless"
                  size="small"
                  type="danger"
                  icon={<IconDelete />}
                  onClick={() =>
                    Modal.confirm({
                      title: "删除评论？",
                      content: "此操作只影响当前浏览器中的 Demo 数据。",
                      onOk: () => {
                        deleteComment(item.id);
                      },
                    })
                  }
                >
                  删除
                </Button>
              </footer>
            </article>
          ))
        ) : (
          <Empty title="暂无评论" />
        )}
      </div>
    </RecordPanel>
  );
}

function Calls({
  entityType,
  entityId,
  contactId,
  distributorId,
}: {
  entityType: EntityType;
  entityId: string;
  contactId: string;
  distributorId: string;
}) {
  const { state, addCall, canWrite } = useCrm();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    direction: "OUTBOUND",
    contactId,
    occurredAt: new Date().toISOString().slice(0, 16),
    durationMinutes: 20,
    summary: "",
    result: "已接通",
    nextAction: "",
  });
  const rows = state.calls.filter(
    (item) => item.entityType === entityType && item.entityId === entityId,
  );
  const contacts = state.contacts.filter(
    (item) => item.distributorId === distributorId,
  );
  const submit = () => {
    if (!form.summary.trim() || !Number.isFinite(Date.parse(form.occurredAt))) {
      Toast.warning("请填写通话摘要和有效时间");
      return;
    }
    const saved = addCall({
      entityType,
      entityId,
      contactId: form.contactId,
      occurredAt: new Date(form.occurredAt).toISOString(),
      direction: form.direction as "INBOUND" | "OUTBOUND",
      durationMinutes: form.durationMinutes,
      summary: form.summary,
      result: form.result,
      nextAction: form.nextAction,
    });
    if (saved) setOpen(false);
  };
  return (
    <RecordPanel
      title="电话记录"
      description="记录来电、去电、联系人、时间、结果与下一步行动。"
      action={
        <Button
          disabled={!canWrite}
          icon={<IconPlus />}
          onClick={() => setOpen(true)}
        >
          添加电话记录
        </Button>
      }
    >
      <div className="record-list">
        {rows.length ? (
          rows.map((item) => (
            <article key={item.id}>
              <header>
                <strong>
                  {item.direction === "INBOUND" ? "来电" : "去电"} ·{" "}
                  {item.durationMinutes} 分钟
                </strong>
                <time>{dateTime(item.occurredAt)}</time>
              </header>
              <p>{item.summary}</p>
              <small>
                {
                  state.contacts.find(
                    (contact) => contact.id === item.contactId,
                  )?.name
                }{" "}
                · {item.result === "Connected" ? "已接通" : item.result} ·
                下一步：{item.nextAction || "—"}
              </small>
            </article>
          ))
        ) : (
          <Empty title="暂无电话记录" />
        )}
      </div>
      <FormSideSheet
        visible={open}
        title="添加电话记录"
        onCancel={() => setOpen(false)}
        onOk={submit}
      >
        <div className="form-stack">
          <label>
            方向
            <Select
              aria-label="方向"
              value={form.direction}
              onChange={(value) =>
                setForm((current) => ({ ...current, direction: String(value) }))
              }
              optionList={[
                { value: "INBOUND", label: "来电" },
                { value: "OUTBOUND", label: "去电" },
              ]}
            />
          </label>
          <label>
            联系人
            <Select
              aria-label="联系人"
              filter
              value={form.contactId}
              onChange={(value) =>
                setForm((current) => ({ ...current, contactId: String(value) }))
              }
              optionList={contacts.map((item) => ({
                value: item.id,
                label: item.name,
              }))}
            />
          </label>
          <label>
            日期与时间
            <Input
              aria-label="日期与时间"
              type="datetime-local"
              value={form.occurredAt}
              onChange={(value) =>
                setForm((current) => ({ ...current, occurredAt: value }))
              }
            />
          </label>
          <label>
            时长（分钟）
            <Input
              aria-label="时长（分钟）"
              type="number"
              value={String(form.durationMinutes)}
              onChange={(value) =>
                setForm((current) => ({
                  ...current,
                  durationMinutes: Number(value),
                }))
              }
            />
          </label>
          <label>
            通话摘要
            <TextArea
              aria-label="通话摘要"
              value={form.summary}
              onChange={(value) =>
                setForm((current) => ({ ...current, summary: value }))
              }
            />
          </label>
          <label>
            通话结果
            <Input
              aria-label="通话结果"
              value={form.result}
              onChange={(value) =>
                setForm((current) => ({ ...current, result: value }))
              }
            />
          </label>
          <label>
            下一步行动
            <Input
              aria-label="下一步行动"
              value={form.nextAction}
              onChange={(value) =>
                setForm((current) => ({ ...current, nextAction: value }))
              }
            />
          </label>
        </div>
      </FormSideSheet>
    </RecordPanel>
  );
}

function Tasks({
  entityType,
  entityId,
  distributorId,
}: {
  entityType: EntityType;
  entityId: string;
  distributorId: string;
}) {
  const { state, addTask, updateTask, canWrite } = useCrm();
  const [open, setOpen] = useState(false);
  const owners = getAssignableOwnersForDistributor(state.users, distributorId);
  const [form, setForm] = useState({
    title: "",
    ownerId: owners[0]?.id || "",
    dueAt: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
    priority: "MEDIUM",
  });
  const rows = state.tasks.filter(
    (item) => item.relationType === entityType && item.relationId === entityId,
  );
  const submit = () => {
    if (!form.title.trim() || !Number.isFinite(Date.parse(form.dueAt))) {
      Toast.warning("请填写任务名称和有效时间");
      return;
    }
    const saved = addTask({
      title: form.title,
      ownerId: form.ownerId,
      distributorId,
      relationType: entityType,
      relationId: entityId,
      dueAt: new Date(form.dueAt).toISOString(),
      priority: form.priority as CrmTask["priority"],
      status: "OPEN",
      description: "Created from record workspace",
    });
    if (saved) setOpen(false);
  };
  return (
    <RecordPanel
      title="任务"
      description="创建、分配、完成或取消与当前记录关联的任务。"
      action={
        <Button
          disabled={!canWrite}
          icon={<IconPlus />}
          onClick={() => setOpen(true)}
        >
          创建任务
        </Button>
      }
    >
      <div className="task-list">
        {rows.length ? (
          rows.map((item) => (
            <article key={item.id}>
              <div>
                <StatusTag
                  value={item.status}
                  label={
                    (
                      {
                        OPEN: "进行中",
                        DONE: "已完成",
                        CANCELED: "已取消",
                      } as const
                    )[item.status]
                  }
                />
                <strong>{item.title}</strong>
                <small>
                  {state.users.find((user) => user.id === item.ownerId)?.name} ·{" "}
                  {dateTime(item.dueAt)}
                </small>
              </div>
              <div>
                {item.status === "OPEN" && (
                  <>
                    <Button
                      disabled={!canWrite}
                      size="small"
                      onClick={() => updateTask(item.id, { status: "DONE" })}
                    >
                      完成
                    </Button>
                    <Button
                      disabled={!canWrite}
                      size="small"
                      type="tertiary"
                      onClick={() =>
                        updateTask(item.id, { status: "CANCELED" })
                      }
                    >
                      取消
                    </Button>
                  </>
                )}
              </div>
            </article>
          ))
        ) : (
          <Empty title="暂无关联任务" />
        )}
      </div>
      <FormSideSheet
        visible={open}
        title="创建任务"
        onCancel={() => setOpen(false)}
        onOk={submit}
      >
        <div className="form-stack">
          <label>
            任务名称
            <Input
              aria-label="任务名称"
              value={form.title}
              onChange={(value) =>
                setForm((current) => ({ ...current, title: value }))
              }
            />
          </label>
          <label>
            负责人
            <Select
              aria-label="任务负责人"
              value={form.ownerId}
              onChange={(value) =>
                setForm((current) => ({ ...current, ownerId: String(value) }))
              }
              optionList={owners.map((user) => ({
                value: user.id,
                label: user.name,
              }))}
            />
          </label>
          <label>
            到期日期
            <Input
              aria-label="到期日期"
              type="datetime-local"
              value={form.dueAt}
              onChange={(value) =>
                setForm((current) => ({ ...current, dueAt: value }))
              }
            />
          </label>
          <label>
            优先级
            <Select
              aria-label="优先级"
              value={form.priority}
              onChange={(value) =>
                setForm((current) => ({ ...current, priority: String(value) }))
              }
              optionList={[
                { value: "LOW", label: "低" },
                { value: "MEDIUM", label: "中" },
                { value: "HIGH", label: "高" },
              ]}
            />
          </label>
        </div>
      </FormSideSheet>
    </RecordPanel>
  );
}

export function EntityNotes({
  entityType,
  entityId,
}: {
  entityType: RecordEntityType;
  entityId: string;
}) {
  const { state, addNote, updateNote, deleteNote, canWrite } = useCrm();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editing, setEditing] = useState("");
  const rows = state.notes.filter(
    (item) => item.entityType === entityType && item.entityId === entityId,
  );
  const clear = () => {
    setTitle("");
    setBody("");
    setEditing("");
  };
  const save = () => {
    const saved = editing
      ? updateNote(editing, { title, body })
      : addNote({ entityType, entityId, title, body });
    if (saved) clear();
  };
  return (
    <RecordPanel title="笔记" description="记录产品需求、会议摘要与内部判断。">
      <div className="note-compose form-grid">
        <Input value={title} onChange={setTitle} placeholder="笔记标题" />
        <TextArea
          value={body}
          onChange={setBody}
          placeholder="填写笔记内容…"
          autosize={{ minRows: 3 }}
        />
        <div className="button-row">
          <Button
            theme="solid"
            disabled={!canWrite || !title || !body}
            onClick={save}
          >
            {editing ? "更新笔记" : "保存笔记"}
          </Button>
          {editing && <Button onClick={clear}>取消</Button>}
        </div>
      </div>
      <div className="record-list">
        {rows.length ? (
          rows.map((item) => (
            <article key={item.id}>
              <header>
                <strong>{item.title}</strong>
                <time>{dateTime(item.createdAt)}</time>
              </header>
              <p>{item.body}</p>
              <footer>
                <Button
                  disabled={!canWrite}
                  theme="borderless"
                  size="small"
                  icon={<IconEdit />}
                  onClick={() => {
                    setEditing(item.id);
                    setTitle(item.title);
                    setBody(item.body);
                  }}
                >
                  编辑
                </Button>
                <Button
                  disabled={!canWrite}
                  theme="borderless"
                  type="danger"
                  size="small"
                  onClick={() =>
                    Modal.confirm({
                      title: "删除笔记？",
                      content: "此操作会从当前 Demo 数据中删除这条笔记。",
                      onOk: () => {
                        deleteNote(item.id);
                      },
                    })
                  }
                >
                  删除
                </Button>
              </footer>
            </article>
          ))
        ) : (
          <Empty title="暂无笔记" />
        )}
      </div>
    </RecordPanel>
  );
}

export function EntityAttachments({
  entityType,
  entityId,
}: {
  entityType: RecordEntityType;
  entityId: string;
}) {
  const { state, addAttachment, deleteAttachment, canWrite } = useCrm();
  const rows = state.attachments.filter(
    (item) => item.entityType === entityType && item.entityId === entityId,
  );
  const accepted =
    ".png,.jpg,.jpeg,.webp,.mp4,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx";
  return (
    <RecordPanel
      title="附件"
      description="集中管理与当前记录相关的资料，支持预览、下载与删除。"
      action={
        <Upload
          disabled={!canWrite}
          action=""
          accept={accepted}
          uploadTrigger="custom"
          showUploadList={false}
          onFileChange={(files) => {
            const file = files.at(-1);
            if (!file) return;
            addAttachment({
              entityType,
              entityId,
              name: file.name,
              mimeType: file.type || "application/octet-stream",
              size: file.size,
              objectUrl: URL.createObjectURL(file),
            });
          }}
        >
          <Button icon={<IconUpload />}>上传</Button>
        </Upload>
      }
    >
      <div className="attachment-grid">
        {rows.length ? (
          rows.map((item) => (
            <article key={item.id}>
              <div>
                <span className="file-type">
                  {item.name.split(".").at(-1)?.toUpperCase()}
                </span>
                <strong>{item.name}</strong>
                <small>
                  {Math.max(1, Math.round(item.size / 1024))} KB ·{" "}
                  {dateTime(item.createdAt)}
                </small>
              </div>
              <footer>
                {item.objectUrl && (
                  <Button
                    size="small"
                    onClick={() => window.open(item.objectUrl, "_blank")}
                  >
                    预览
                  </Button>
                )}
                <a
                  className="crm-download-link"
                  href={
                    item.objectUrl ||
                    `data:text/plain,Mock file: ${encodeURIComponent(item.name)}`
                  }
                  download={item.name}
                >
                  下载
                </a>
                <Button
                  disabled={!canWrite}
                  size="small"
                  type="danger"
                  onClick={() =>
                    Modal.confirm({
                      title: "删除附件？",
                      content: "此操作会从当前 Demo 数据中删除这个文件。",
                      onOk: () => {
                        deleteAttachment(item.id);
                      },
                    })
                  }
                >
                  删除
                </Button>
              </footer>
            </article>
          ))
        ) : (
          <Empty title="暂无附件" />
        )}
      </div>
    </RecordPanel>
  );
}
