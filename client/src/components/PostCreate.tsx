import { Create, SimpleForm, TextInput, DateInput, required } from "react-admin";
import type { Post } from "../types";
import { useTranslation } from 'react-i18next'

const PostCreate = () => {
  const { t } = useTranslation()
  return (
    <Create<Post> title={t('createAPost', 'Create a Post')}>
      <SimpleForm>
        <TextInput source="title" validate={required()} />
        <TextInput multiline source="body" />
        <DateInput label={t('published', 'Published')} source="publishedAt" />
      </SimpleForm>
    </Create>
  );
};

export default PostCreate;
